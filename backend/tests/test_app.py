import io
from unittest.mock import MagicMock, patch

from langchain_core.embeddings import Embeddings
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

from app.core.config import settings
from app.rag.vector_store import vector_store_manager


def make_brochure_pdf(pages_content: list[str]) -> bytes:
    """Create a realistic multi-page PDF brochure in memory using ReportLab."""
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=letter)
    for page_text in pages_content:
        text_obj = c.beginText(40, 750)
        text_obj.setFont("Helvetica", 10)
        for line in page_text.split("\n"):
            text_obj.textLine(line)
        c.drawText(text_obj)
        c.showPage()
    c.save()
    return buffer.getvalue()


ALCAZAR_PDF = make_brochure_pdf(
    [
        (
            "Hyundai Alcazar 2025 Official Brochure\n"
            "The Hyundai Alcazar is a 6-seater and 7-seater SUV.\n"
            "Engine Specifications:\n"
            "1.5 l Turbo GDi Petrol: 160 PS power at 5500 rpm, 253 Nm torque, 6-speed MT or 7-speed DCT.\n"
            "1.5 l U2 CRDi Diesel: 116 PS power at 4000 rpm, 250 Nm torque, 6-speed MT or 6-speed AT.\n"
            "Dimensions: Length 4560 mm, Width 1800 mm, Height 1710 mm, Wheelbase 2760 mm."
        ),
        (
            "Hyundai Alcazar 2025 Variants & Features\n"
            "Variants: Executive, Prestige, Platinum, Signature.\n"
            "Prestige Variant: Panoramic sunroof, 10.25-inch touchscreen, 6 airbags, ESC, rear AC vents.\n"
            "Signature Variant Exclusive Features: Dual-tone leatherette captain seats (6-seater), "
            "ventilated front and 2nd row seats, Bose 8-speaker premium sound system, "
            "Level 2 ADAS with 19 safety features, blind spot view monitor, 360-degree surround view camera."
        ),
    ]
)

CRETA_PDF = make_brochure_pdf(
    [
        (
            "Hyundai Creta 2025 Official Brochure\n"
            "The Hyundai Creta is a 5-seater compact SUV.\n"
            "Engine Options:\n"
            "1.5 l MPi Petrol (115 PS, 144 Nm), 1.5 l Turbo GDi Petrol (160 PS, 253 Nm), 1.5 l Diesel (116 PS, 250 Nm).\n"
            "Dimensions: Length 4330 mm, Width 1790 mm, Height 1635 mm, Wheelbase 2610 mm.\n"
            "Safety & Tech: 6 airbags standard, Level 2 ADAS, dual 10.25-inch integrated screens, ventilated front seats."
        )
    ]
)

I20_PDF = make_brochure_pdf(
    [
        (
            "Hyundai i20 2025 Official Brochure\n"
            "The Hyundai i20 is a 5-seater premium hatchback.\n"
            "Engine: 1.2 l Kappa Petrol (83 PS MT / 88 PS IVT), 114.7 Nm torque.\n"
            "Features: 10.25-inch HD infotainment, Bose 7-speaker sound system, electric sunroof, 6 airbags, TPMS.\n"
            "Best suited for agile city commuting and modern technology lovers."
        )
    ]
)

AURA_PDF = make_brochure_pdf(
    [
        (
            "Hyundai Aura 2025 Official Brochure\n"
            "The Hyundai Aura is a 5-seater compact sedan with 402-litre boot space.\n"
            "Engine: 1.2 l Kappa Petrol (83 PS, 113.8 Nm) and Hy-CNG Duo factory-fitted CNG (69 PS, 95.2 Nm).\n"
            "Safety: 6 airbags, ESC, Hill Start Assist, Rear Parking Camera.\n"
            "Ideal for families needing large luggage boot capacity and economical daily commutes."
        )
    ]
)


class FakeSentenceTransformerEmbeddings(Embeddings):
    """Deterministic lightweight local embeddings for offline sandbox testing."""

    def __call__(self, text: str) -> list[float]:
        return self.embed_query(text)

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self.embed_query(t) for t in texts]

    def embed_query(self, text: str) -> list[float]:
        # Bag-of-keywords + char-trigram hashing into 64-dim unit vector
        vec = [0.0] * 64
        lower = text.lower()
        for token in lower.split():
            idx = hash(token) % 64
            vec[idx] += 1.0
        for i in range(max(0, len(lower) - 2)):
            tri = lower[i : i + 3]
            idx = hash(tri) % 64
            vec[idx] += 0.25
        norm = sum(x * x for x in vec) ** 0.5 or 1.0
        return [x / norm for x in vec]


def _register_and_login(client, email: str, name: str = "Test User", password: str = "StrongPass123!"):
    reg = client.post(
        "/api/auth/register",
        json={"name": name, "email": email, "password": password},
    )
    assert reg.status_code == 201, reg.text
    token = reg.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}, reg.json()["user"]


def test_auth_and_security_flow(client):
    # Unauthorized access blocked
    assert client.get("/api/documents").status_code == 401
    assert client.get("/api/dashboard/stats").status_code == 401
    assert client.get("/api/chat/sessions").status_code == 401

    # Register & login
    headers, user = _register_and_login(client, "alice@hyundai.com", "Alice")
    assert user["email"] == "alice@hyundai.com"

    # Duplicate email rejected
    dup = client.post(
        "/api/auth/register",
        json={"name": "Alice 2", "email": "alice@hyundai.com", "password": "StrongPass123!"},
    )
    assert dup.status_code == 409

    # Invalid login rejected
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "alice@hyundai.com", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401

    # Valid login
    good_login = client.post(
        "/api/auth/login",
        json={"email": "alice@hyundai.com", "password": "StrongPass123!"},
    )
    assert good_login.status_code == 200
    assert "access_token" in good_login.json()

    # Forgot & reset password flow
    forgot = client.post("/api/auth/forgot-password", json={"email": "alice@hyundai.com"})
    assert forgot.status_code == 200
    reset_token = forgot.json()["reset_token"]
    assert reset_token

    reset = client.post(
        "/api/auth/reset-password",
        json={"token": reset_token, "new_password": "NewStrongPassword99!"},
    )
    assert reset.status_code == 200

    login_after_reset = client.post(
        "/api/auth/login",
        json={"email": "alice@hyundai.com", "password": "NewStrongPassword99!"},
    )
    assert login_after_reset.status_code == 200


def test_full_rag_document_and_chat_workflow(client, monkeypatch):
    # Use deterministic offline embeddings so tests run in sandbox without HuggingFace download
    monkeypatch.setattr(
        vector_store_manager, "get_embeddings", lambda: FakeSentenceTransformerEmbeddings()
    )

    headers_a, _ = _register_and_login(client, "consultant_a@hyundai.com", "Consultant A")
    headers_b, _ = _register_and_login(client, "consultant_b@hyundai.com", "Consultant B")

    # 1. File validation checks
    bad_ext = client.post(
        "/api/documents/upload",
        headers=headers_a,
        files={"file": ("notes.txt", b"not a pdf", "text/plain")},
    )
    assert bad_ext.status_code == 400

    bad_sig = client.post(
        "/api/documents/upload",
        headers=headers_a,
        files={"file": ("fake.pdf", b"not real pdf bytes", "application/pdf")},
    )
    assert bad_sig.status_code == 400

    # 2. Unsupported question before uploading brochures (no hallucination)
    empty_ask = client.post(
        "/api/chat/ask",
        headers=headers_a,
        json={"question": "What are the features of Hyundai Alcazar?"},
    )
    assert empty_ask.status_code == 200
    assert "no processed hyundai pdf brochures" in empty_ask.json()["assistant_message"]["content"].lower()

    # 3. Upload 4 realistic brochures
    uploads = [
        ("Hyundai_Alcazar_2025_Brochure.pdf", ALCAZAR_PDF, "Hyundai Alcazar"),
        ("Hyundai_Creta_2025_Brochure.pdf", CRETA_PDF, "Hyundai Creta"),
        ("Hyundai_i20_2025_Brochure.pdf", I20_PDF, "Hyundai i20"),
        ("Hyundai_Aura_2025_Brochure.pdf", AURA_PDF, "Hyundai Aura"),
    ]
    doc_ids = {}
    for fname, pdf_bytes, expected_model in uploads:
        res = client.post(
            "/api/documents/upload",
            headers=headers_a,
            files={"file": (fname, pdf_bytes, "application/pdf")},
        )
        assert res.status_code == 201, res.text
        body = res.json()
        assert body["processing_status"] == "Completed"
        assert body["vehicle_model"] == expected_model
        assert body["model_year"] == "2025"
        assert body["chunk_count"] >= 1
        doc_ids[expected_model] = body["id"]

    # Duplicate upload prevented via SHA-256 hash
    dup_upload = client.post(
        "/api/documents/upload",
        headers=headers_a,
        files={"file": ("Alcazar_Copy.pdf", ALCAZAR_PDF, "application/pdf")},
    )
    assert dup_upload.status_code == 409

    # Cross-user isolation check (User B cannot view or delete User A's document)
    assert (
        client.get(f"/api/documents/{doc_ids['Hyundai Alcazar']}", headers=headers_b).status_code
        == 404
    )

    # Update vehicle model manually
    patch_res = client.patch(
        f"/api/documents/{doc_ids['Hyundai Alcazar']}",
        headers=headers_a,
        json={"vehicle_model": "Hyundai Alcazar", "model_year": "2025"},
    )
    assert patch_res.status_code == 200

    # 4. Test RAG Q&A with mocked Groq LLM verifying real retrieved context & citations
    captured_prompts = []

    def fake_groq_invoke(messages):
        user_msg = messages[-1].content
        captured_prompts.append(user_msg)
        resp = MagicMock()
        resp.content = (
            "## 1. Direct Answer\n"
            "Grounded response based on retrieved Hyundai brochure context.\n\n"
            "## 6. Source Documents\n"
            "- Cited from uploaded brochures."
        )
        return resp

    monkeypatch.setattr(settings, "GROQ_API_KEY", "gsk_test_mock_key")
    with patch("app.rag.llm_chain.ChatGroq") as mock_chat_groq:
        mock_chat_groq.return_value.invoke.side_effect = fake_groq_invoke

        # A. Alcazar feature retrieval
        q1 = client.post(
            "/api/chat/ask",
            headers=headers_a,
            json={"question": "What are the features of Hyundai Alcazar?"},
        )
        assert q1.status_code == 200, q1.text
        q1_data = q1.json()
        assert q1_data["intent"] == "feature_specs"
        assert "Hyundai Alcazar" in q1_data["detected_models"]
        assert any(s["document_name"] == "Hyundai_Alcazar_2025_Brochure.pdf" for s in q1_data["sources"])
        assert "160 PS" in captured_prompts[-1]

        session_id = q1_data["session_id"]

        # B. Alcazar vs Creta comparison
        q2 = client.post(
            "/api/chat/ask",
            headers=headers_a,
            json={
                "question": "Compare Hyundai Alcazar and Hyundai Creta.",
                "session_id": session_id,
            },
        )
        assert q2.status_code == 200
        q2_data = q2.json()
        assert q2_data["intent"] == "comparison"
        cited_docs = {s["document_name"] for s in q2_data["sources"]}
        assert "Hyundai_Alcazar_2025_Brochure.pdf" in cited_docs
        assert "Hyundai_Creta_2025_Brochure.pdf" in cited_docs

        # C. Alcazar variant comparison
        q3 = client.post(
            "/api/chat/ask",
            headers=headers_a,
            json={
                "question": "What is the difference between Alcazar Signature and Prestige variants?",
                "session_id": session_id,
            },
        )
        assert q3.status_code == 200
        assert q3.json()["intent"] == "variant_comparison"
        assert "Signature Variant Exclusive Features" in captured_prompts[-1]

        # D. i20 vs Aura recommendation
        q4 = client.post(
            "/api/chat/ask",
            headers=headers_a,
            json={
                "question": "Compare Hyundai i20 and Hyundai Aura. Which is suitable for daily usage and family?",
                "session_id": session_id,
            },
        )
        assert q4.status_code == 200
        assert q4.json()["intent"] == "recommendation"
        cited_rec = {s["document_name"] for s in q4.json()["sources"]}
        assert "Hyundai_i20_2025_Brochure.pdf" in cited_rec
        assert "Hyundai_Aura_2025_Brochure.pdf" in cited_rec

    # 5. Chat History verification (get, rename, clear, delete)
    sess_detail = client.get(f"/api/chat/sessions/{session_id}", headers=headers_a)
    assert sess_detail.status_code == 200
    assert len(sess_detail.json()["messages"]) == 8  # 4 user + 4 assistant

    renamed = client.patch(
        f"/api/chat/sessions/{session_id}",
        headers=headers_a,
        json={"title": "Alcazar & Creta Consultation"},
    )
    assert renamed.status_code == 200
    assert renamed.json()["title"] == "Alcazar & Creta Consultation"

    # 6. Dashboard stats verification
    stats = client.get("/api/dashboard/stats", headers=headers_a)
    assert stats.status_code == 200
    stats_body = stats.json()
    assert stats_body["total_brochures"] == 4
    assert stats_body["completed_documents"] == 4
    assert stats_body["failed_documents"] == 0
    assert stats_body["total_conversations"] == 2

    # 7. Delete document & verify vector chunks removed
    alcazar_id = doc_ids["Hyundai Alcazar"]
    before_vectors = vector_store_manager.total_vectors_for_user(
        client.get("/api/auth/me", headers=headers_a).json()["id"]
    )
    del_res = client.delete(f"/api/documents/{alcazar_id}", headers=headers_a)
    assert del_res.status_code == 200
    after_vectors = vector_store_manager.total_vectors_for_user(
        client.get("/api/auth/me", headers=headers_a).json()["id"]
    )
    assert after_vectors < before_vectors

    # Delete chat session
    assert client.delete(f"/api/chat/sessions/{session_id}", headers=headers_a).status_code == 200
