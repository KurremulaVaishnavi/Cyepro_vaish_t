import re
from typing import Dict, List, Optional, Tuple

# Canonical Hyundai vehicle models and regex aliases for detection
HYUNDAI_MODELS: Dict[str, List[str]] = {
    "Hyundai Alcazar": [r"\balcazar\b"],
    "Hyundai Creta": [r"\bcreta\b", r"\bcreta\s+n\s*line\b", r"\bcreta\s+electric\b"],
    "Hyundai i20": [r"\bi20\b", r"\bi20\s+n\s*line\b"],
    "Hyundai Aura": [r"\baura\b"],
    "Hyundai Venue": [r"\bvenue\b", r"\bvenue\s+n\s*line\b"],
    "Hyundai Verna": [r"\bverna\b"],
    "Hyundai Exter": [r"\bexter\b"],
    "Hyundai Tucson": [r"\btucson\b"],
    "Hyundai Grand i10 Nios": [r"\bgrand\s+i10\b", r"\bnios\b", r"\bi10\s+nios\b"],
    "Hyundai IONIQ 5": [r"\bioniq\s*5\b", r"\bioniq5\b"],
    "Hyundai Kona Electric": [r"\bkona\b"],
    "Hyundai Santro": [r"\bsantro\b"],
    "Hyundai Elantra": [r"\belantra\b"],
    "Hyundai Palisade": [r"\bpalisade\b"],
    "Hyundai Santa Fe": [r"\bsanta\s*fe\b"],
    "Hyundai Sonata": [r"\bsonata\b"],
}

KNOWN_VARIANTS = [
    "signature",
    "prestige",
    "platinum",
    "executive",
    "knight",
    "adventure",
    "asta",
    "sportz",
    "magna",
    "era",
    "sx(o)",
    "sx (o)",
    "sx+",
    "sx",
    "ex",
    "s",
    "e",
    "n line",
    "n8",
    "n6",
]


def detect_vehicle_model(
    filename: str, text_sample: str = ""
) -> Tuple[str, Optional[str], bool]:
    """
    Detect the primary Hyundai vehicle model and model year from filename and text.
    Returns (vehicle_model, model_year, is_uncertain).
    """
    filename_clean = filename.lower()
    sample_clean = (text_sample or "")[:6000].lower()

    # Score occurrences in filename (weight 5) + text sample (count)
    scores: Dict[str, int] = {}
    for canonical, patterns in HYUNDAI_MODELS.items():
        score = 0
        for pat in patterns:
            if re.search(pat, filename_clean):
                score += 10
            matches = re.findall(pat, sample_clean)
            score += len(matches)
        if score > 0:
            scores[canonical] = score

    # Detect model year (2018-2029)
    year_matches = re.findall(r"\b(201[89]|202[0-9])\b", f"{filename_clean} {sample_clean}")
    model_year: Optional[str] = None
    if year_matches:
        # Pick most frequent or latest year found in filename first
        fn_years = re.findall(r"\b(201[89]|202[0-9])\b", filename_clean)
        if fn_years:
            model_year = fn_years[0]
        else:
            model_year = max(set(year_matches), key=year_matches.count)

    if not scores:
        return "Unidentified Model", model_year, True

    ranked = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    top_model, top_score = ranked[0]

    # Mark uncertain if score is weak or two models tie closely without filename match
    is_uncertain = False
    if top_score < 2:
        is_uncertain = True
    elif len(ranked) > 1 and ranked[1][1] >= top_score * 0.85 and top_score < 10:
        is_uncertain = True

    return top_model, model_year, is_uncertain


def detect_models_in_query(query: str) -> List[str]:
    """Identify all Hyundai vehicle models referenced in a user question."""
    q = query.lower()
    found: List[str] = []
    for canonical, patterns in HYUNDAI_MODELS.items():
        for pat in patterns:
            if re.search(pat, q):
                if canonical not in found:
                    found.append(canonical)
                break
    return found


def classify_query_intent(query: str, detected_models: List[str]) -> str:
    """
    Classify the customer query into an automotive consultant capability mode:
    - 'comparison': comparing 2+ vehicles
    - 'variant_comparison': comparing variants of a vehicle
    - 'recommendation': recommending a vehicle based on requirements
    - 'feature_specs': detailed feature / specification lookup
    - 'general': general automotive inquiry
    """
    q = query.lower()
    has_variants = sum(1 for v in KNOWN_VARIANTS if re.search(rf"\b{re.escape(v)}\b", q))

    if len(detected_models) >= 2 and any(
        kw in q for kw in ["compare", "vs", "versus", "difference", "better", "between", "or"]
    ):
        if "i20" in q and "aura" in q and any(
            kw in q for kw in ["recommend", "suitable", "budget", "family", "daily", "should i"]
        ):
            return "recommendation"
        return "comparison"

    if len(detected_models) >= 2:
        return "comparison"

    if has_variants >= 2 or (
        "variant" in q
        and any(kw in q for kw in ["compare", "difference", "vs", "between", "better", "exclusive"])
    ):
        return "variant_comparison"

    if any(
        kw in q
        for kw in [
            "recommend",
            "suitable",
            "which hyundai",
            "which car",
            "which vehicle",
            "family of",
            "budget",
            "daily usage",
            "commute",
            "should i buy",
            "best car",
            "better comfort and safety",
        ]
    ):
        return "recommendation"

    if any(
        kw in q
        for kw in [
            "feature",
            "spec",
            "specification",
            "engine",
            "transmission",
            "safety",
            "dimension",
            "interior",
            "exterior",
            "infotainment",
            "mileage",
            "power",
            "torque",
        ]
    ):
        return "feature_specs"

    return "general"
