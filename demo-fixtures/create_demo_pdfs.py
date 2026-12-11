from pathlib import Path


def pdf_bytes(lines: list[str]) -> bytes:
    escaped = []
    for index, line in enumerate(lines):
        safe = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        escaped.append(f"BT /F1 10 Tf 48 {760 - index * 15} Td ({safe}) Tj ET")
    stream = "\n".join(escaped).encode("latin-1", errors="replace")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
        b"<< /Length " + str(len(stream)).encode("ascii") + b" >>\nstream\n" + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    output = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for number, body in enumerate(objects, 1):
        offsets.append(len(output))
        output.extend(f"{number} 0 obj\n".encode("ascii"))
        output.extend(body)
        output.extend(b"\nendobj\n")
    xref = len(output)
    output.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    output.extend(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        output.extend(f"{offset:010d} 00000 n \n".encode("ascii"))
    output.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode("ascii")
    )
    return bytes(output)


FIXTURES = {
    "SIH_Industrial_Digital_Tender.pdf": [
        "Government of Maharashtra - Department of Digital Infrastructure",
        "REQUEST FOR PROPOSAL: Supply and Maintenance of Industrial IoT Gateways",
        "Tender reference: GEM/2026/B/994120",
        "Bid submission deadline: 30 September 2026",
        "REQUIREMENT: FIN-01|FINANCIAL|mandatory|Average annual turnover must be at least INR 1 Crore|AUDITED_FINANCIAL|annual_turnover|1 Cr",
        "REQUIREMENT: GST-01|IDENTITY|mandatory|Valid GST registration is required|GST_CERTIFICATE|gstin|EXISTS",
        "REQUIREMENT: CERT-01|CERTIFICATIONS|mandatory|ISO 9001 certification must be valid on the bid date|ISO_CERTIFICATE|certificate_number|EXISTS",
        "REQUIREMENT: TECH-01|TECHNICAL|mandatory|At least three comparable government deployments are required|PROJECT_EXPERIENCE|comparable_projects|3",
        "The procuring authority will review eligibility evidence before commercial evaluation.",
    ],
    "CA_Certificate.pdf": [
        "CHARTERED ACCOUNTANT CERTIFICATE",
        "Apex Heavy Industries Ltd.",
        "Certificate reference: CA/AHI/2026/0142",
        "Average annual turnover for the preceding three financial years:",
        "Rs. 1,42,00,000/- (Indian Rupees One Crore Forty Two Lakh only)",
        "Issued for procurement eligibility verification.",
        "CA_Certificate demo evidence",
    ],
    "Tender_Corrigendum.pdf": [
        "Government of Maharashtra - Corrigendum No. 1",
        "Tender reference: GEM/2026/B/994120",
        "CORRIGENDUM: FIN-01|THRESHOLD_CHANGED|Average annual turnover must be at least INR 1 Crore|Average annual turnover must be at least INR 2 Crore|annual_turnover|>=|2 Cr",
        "The remaining eligibility clauses are unchanged.",
    ],
}


def main() -> None:
    target = Path(__file__).parent
    for filename, lines in FIXTURES.items():
        (target / filename).write_bytes(pdf_bytes(lines))
    print(f"Generated {len(FIXTURES)} valid demo PDFs in {target}")


if __name__ == "__main__":
    main()
