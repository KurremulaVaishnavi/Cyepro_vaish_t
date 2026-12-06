from typing import Any, Dict, List, Optional, Tuple

from langchain_core.documents import Document as LCDocument
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langchain_groq import ChatGroq

from app.core.config import settings
from app.schemas.chat import SourceCitation
from app.utils.hyundai_models import classify_query_intent, detect_models_in_query


SYSTEM_PROMPT_TEMPLATE = """You are the **Hyundai AI Automotive Assistant**, a friendly, professional Hyundai automotive consultant.
Your ONLY knowledge source for Hyundai vehicle specifications, features, variants, dimensions, safety, and comparisons is the **Retrieved Hyundai Brochure Context** provided below.

STRICT GROUNDING RULES (NEVER VIOLATE):
1. Answer ONLY using facts explicitly present in the Retrieved Hyundai Brochure Context.
2. NEVER invent, estimate, or recall from memory any specifications, engine figures, prices, mileage/fuel economy numbers, dimensions, variants, or safety ratings that are not in the retrieved context.
3. NEVER output robotic placeholder phrases such as "I couldn't find this information in the uploaded Hyundai brochures." or "Key Specifications: None".
4. If the retrieved context does not contain vehicle brochure specifications (or lacks the specific detail asked), respond naturally and concisely in plain conversational paragraphs: briefly state what is missing or what document was found, and invite the customer to upload the relevant official Hyundai PDF brochure (e.g., Alcazar, Creta, i20, or Aura) in Document Management.
5. Only include headings/sections (such as Key Specifications, Comparison Table, Recommendation, Source Documents) when they contain actual retrieved facts. NEVER include an empty section or write "None" under a heading.
6. Strictly distinguish between different vehicle variants (e.g., Executive, Prestige, Platinum, Signature, Era, Magna, Sportz, Asta, SX, SX(O)) and highlight features exclusive to particular variants when supported by the brochures.
7. NEVER combine or mix specifications across different model years. Always note the brochure/model-year context when present.
8. Always cite source document names and page numbers (e.g., `Hyundai_Alcazar_Brochure.pdf, Page 4`) when brochure facts are used.

CAPABILITY GUIDANCE FOR THIS QUERY (Intent: {intent}):
{capability_guidance}

FORMATTING GUIDELINES:
- Use clean, natural Markdown.
- When retrieved brochure specs exist, organize your answer clearly with relevant sections (Overview/Answer, Key Specifications, Comparison Table when comparing models/variants, Recommendation when advising a buyer, and Source Documents).
- Skip any section that has no applicable data rather than writing "None" or "N/A".
"""

CAPABILITY_GUIDANCE_MAP: Dict[str, str] = {
    "feature_specs": (
        "Provide structured details across relevant categories supported by the brochure: "
        "Engine, Transmission, Exterior, Interior, Safety, Comfort, Infotainment, Technology, Dimensions, and Performance. "
        "Omit or mark as not specified any category absent from the retrieved text."
    ),
    "comparison": (
        "Generate a structured Markdown Comparison Table comparing the requested Hyundai vehicles across: "
        "Engine, Transmission, Safety, Comfort, Technology, and Dimensions (plus Seating/Other relevant specs if present). "
        "Follow the table with a concise explanation of the key differences strictly backed by the brochures."
    ),
    "variant_comparison": (
        "Compare the requested variants across Engine & Transmission, Safety Features, Seating, Comfort, Infotainment, "
        "Technology, and Exterior/Interior features. Clearly identify features that are exclusive to specific higher or lower variants."
    ),
    "recommendation": (
        "Analyze customer requirements (budget, daily usage, family size, driving conditions, comfort, performance, technology, safety). "
        "Provide: Requirement Summary, Comparison Table of candidate models from uploaded brochures, Recommended Vehicle with clear reasons, "
        "Advantages & Disadvantages, and Missing Information (e.g., if pricing or specific needs aren't in the brochures, ask a relevant follow-up question). "
        "Do NOT invent prices or specs."
    ),
    "general": (
        "Act as a helpful Hyundai consultant answering strictly from the retrieved brochure context. "
        "If the customer's needs are broad, highlight relevant vehicle options from the brochures and ask clarifying follow-up questions if needed."
    ),
}


class GroqConfigError(RuntimeError):
    """Raised when GROQ_API_KEY is missing or invalid."""


def _build_capability_guidance(intent: str) -> str:
    return CAPABILITY_GUIDANCE_MAP.get(intent, CAPABILITY_GUIDANCE_MAP["general"])


def _deduplicate_results(
    results: List[Tuple[LCDocument, float]]
) -> List[Tuple[LCDocument, float]]:
    seen = set()
    unique: List[Tuple[LCDocument, float]] = []
    for doc, score in results:
        key = (
            doc.metadata.get("document_id"),
            doc.metadata.get("page_number"),
            doc.metadata.get("chunk_index"),
        )
        if key not in seen:
            seen.add(key)
            unique.append((doc, score))
    return unique


def retrieve_relevant_context(
    vector_manager: Any,
    query: str,
    user_id: int,
    top_k: int,
    detected_models: List[str],
    vehicle_model_filter: Optional[str] = None,
    available_models: Optional[List[str]] = None,
) -> Tuple[List[Tuple[LCDocument, float]], List[str]]:
    """
    Retrieve relevant brochure chunks using metadata filtering and balanced multi-model search.
    Returns (retrieved_docs_with_scores, missing_requested_models).
    """
    missing_models: List[str] = []
    available_lower = {m.lower(): m for m in (available_models or [])}

    if vehicle_model_filter:
        results = vector_manager.similarity_search(
            query=query,
            user_id=user_id,
            k=top_k,
            vehicle_model=vehicle_model_filter,
        )
        return _deduplicate_results(results), missing_models

    if len(detected_models) >= 2:
        # Balanced retrieval per model so comparisons cover all requested vehicles
        per_model_k = max(4, (top_k // len(detected_models)) + 2)
        combined: List[Tuple[LCDocument, float]] = []
        for model in detected_models:
            model_results = vector_manager.similarity_search(
                query=query,
                user_id=user_id,
                k=per_model_k,
                vehicle_model=model,
            )
            if not model_results and model.lower() not in available_lower:
                missing_models.append(model)
            combined.extend(model_results)

        # Also add a small general query pass to catch cross-cutting context
        general_results = vector_manager.similarity_search(
            query=query, user_id=user_id, k=max(3, top_k // 2)
        )
        combined.extend(general_results)
        return _deduplicate_results(combined)[: max(top_k + 4, 12)], missing_models

    if len(detected_models) == 1:
        target_model = detected_models[0]
        filtered = vector_manager.similarity_search(
            query=query,
            user_id=user_id,
            k=top_k,
            vehicle_model=target_model,
        )
        if filtered:
            return _deduplicate_results(filtered), missing_models
        if target_model.lower() not in available_lower:
            missing_models.append(target_model)
        # Fallback to general search across user's brochures in case model tag differed
        general = vector_manager.similarity_search(query=query, user_id=user_id, k=top_k)
        return _deduplicate_results(general), missing_models

    # General or recommendation query across all user's brochures
    results = vector_manager.similarity_search(
        query=query, user_id=user_id, k=max(top_k, 10)
    )
    return _deduplicate_results(results), missing_models


def format_context_and_citations(
    retrieved: List[Tuple[LCDocument, float]]
) -> Tuple[str, List[SourceCitation]]:
    """Format retrieved chunks for LLM injection and build deduplicated source citations."""
    context_blocks: List[str] = []
    citations: List[SourceCitation] = []
    seen_citation_keys = set()

    for idx, (doc, score) in enumerate(retrieved, start=1):
        meta = doc.metadata or {}
        doc_id = int(meta.get("document_id", 0))
        doc_name = str(meta.get("document_name", "Unknown Brochure"))
        vehicle_model = str(meta.get("vehicle_model", "Hyundai Vehicle"))
        model_year = meta.get("model_year") or "Unspecified"
        page_number = int(meta.get("page_number", 1))

        context_blocks.append(
            f"[Chunk {idx} | Source: {doc_name} | Vehicle Model: {vehicle_model} | "
            f"Model Year: {model_year} | Page: {page_number}]\n{doc.page_content}"
        )

        cit_key = (doc_id, page_number)
        if cit_key not in seen_citation_keys:
            seen_citation_keys.add(cit_key)
            snippet = doc.page_content[:260].replace("\n", " ").strip()
            if len(doc.page_content) > 260:
                snippet += "..."
            citations.append(
                SourceCitation(
                    document_id=doc_id,
                    document_name=doc_name,
                    vehicle_model=vehicle_model,
                    model_year=str(model_year),
                    page_number=page_number,
                    snippet=snippet,
                    score=round(float(score), 4) if score is not None else None,
                )
            )

    return "\n\n---\n\n".join(context_blocks), citations


def generate_rag_response(
    question: str,
    retrieved: List[Tuple[LCDocument, float]],
    intent: str,
    detected_models: List[str],
    missing_models: List[str],
    chat_history: Optional[List[Dict[str, str]]] = None,
) -> Tuple[str, List[SourceCitation]]:
    """
    Generate a grounded Hyundai consultant response using Groq LLM and retrieved brochure context.
    """
    if not settings.GROQ_API_KEY or settings.GROQ_API_KEY == "your_groq_api_key_here":
        raise GroqConfigError(
            "GROQ_API_KEY is not configured. Please add a valid Groq API key to your .env file and restart the backend."
        )

    context_text, citations = format_context_and_citations(retrieved)

    if not context_text.strip():
        no_context_reply = (
            "Please upload the relevant official Hyundai PDF brochure(s) in **2. Document Management** "
            "(for example, Hyundai Alcazar, Creta, i20, or Aura) and wait for indexing to complete so I can answer with verified specifications and page citations."
        )
        return no_context_reply, []

    system_prompt = SYSTEM_PROMPT_TEMPLATE.format(
        intent=intent,
        capability_guidance=_build_capability_guidance(intent),
    )

    missing_note = ""
    if missing_models:
        missing_note = (
            f"\nNOTE: No uploaded brochure specifically matched these requested models: {', '.join(missing_models)}. "
            "Do NOT invent specs for them; clearly state which brochure(s) are missing.\n"
        )

    user_prompt = (
        f"Customer Question: {question}\n"
        f"Detected Vehicle Models in Query: {', '.join(detected_models) if detected_models else 'None explicitly specified'}\n"
        f"{missing_note}\n"
        f"=== RETRIEVED HYUNDAI BROCHURE CONTEXT ===\n"
        f"{context_text}\n"
        f"=== END OF CONTEXT ===\n\n"
        "Respond strictly using the retrieved brochure context above, following the required structure and citing exact document names and page numbers."
    )

    messages: List[Any] = [SystemMessage(content=system_prompt)]
    if chat_history:
        for turn in chat_history[-6:]:
            role = turn.get("role")
            content = turn.get("content", "")
            if role == "user":
                messages.append(HumanMessage(content=content))
            elif role == "assistant":
                messages.append(AIMessage(content=content))

    messages.append(HumanMessage(content=user_prompt))

    llm = ChatGroq(
        api_key=settings.GROQ_API_KEY,
        model=settings.GROQ_MODEL,
        temperature=settings.GROQ_TEMPERATURE,
        max_tokens=settings.GROQ_MAX_TOKENS,
    )
    response = llm.invoke(messages)
    answer_text = response.content if isinstance(response.content, str) else str(response.content)
    return answer_text, citations
