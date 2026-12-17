"""Keep keyword evidence consistent across public listings and résumé PDFs."""
import json
import re
import unicodedata
from pathlib import Path

VOCABULARY = json.loads(
    (Path(__file__).resolve().parents[1] / "src" / "skills.json").read_text(encoding="utf-8")
)


def _pattern(name, aliases):
    choices = "|".join(r"(?<!\.)(?<!node\s)(?<!next\s)(?<!react\s)(?<!vue\s)JS" if term=="JS" else re.escape(term).replace(r"\ ", r"\s+") for term in sorted([name, *aliases], key=len, reverse=True))
    return re.compile(r"(?<![\w+#])(?:" + choices + r")(?![\w+#])", re.IGNORECASE)


_PATTERNS = [(name, _pattern(name, aliases)) for name, aliases in VOCABULARY.items()]



# A bare verb or adjective in prose is weak evidence for a technology.
_AMBIGUOUS = {"C", "Excel", "React", "Rust", "Swift", "Flask", "Pandas", "Angular", "Azure", "Scala"}
_CONTEXT = re.compile(r"\b(?:skills?|languages?|programming|stack|tools?|frameworks?|libraries|developer|development|using|built|proficien\w*|microsoft|ms|api|app|code|frontend|backend|cloud|workbook|pivot|spreadsheet|experience with)\b", re.I)


def evidence(text):
    normalized = unicodedata.normalize("NFKC", text)
    normalized = re.sub(r"\bC\s+Sharp\b", "C#", normalized, flags=re.I)
    found = {}
    for name, pattern in _PATTERNS:
        for hit in pattern.finditer(normalized):
            start, end = hit.span()
            line = normalized[max(0,start-95):start].split("\n")[-1] + hit.group() + normalized[end:end+95].split("\n")[0]
            if re.search(r"\b(?:no(?: experience (?:in|with))?|without|not familiar with|never used|want to learn|planning to learn)\s*$", normalized[max(0,start-45):start], re.I):
                continue
            if name in _AMBIGUOUS and hit.group().lower() == name.lower():
                if re.search(r"\b(?:excel (?:at|in)|react to|swift (?:action|response)|section c\b|grade c\b|vitamin c\b|rust prevention)\b",line,re.I):
                    continue
                if line.strip().lower()!=name.lower() and not _CONTEXT.search(line) and not re.search(r"[,|;/+#]",line):
                    continue
            found[name] = " ".join(line.split())[:210]
            break
    return found


def detect_skills(text):
    return list(evidence(text))


def sections(text):
    groups = {"education": [], "projects": [], "certifications": []}
    active = None
    for raw in text.splitlines():
        line = raw.strip(" \t•-")
        if not line:
            continue
        heading = re.match(r"^(education|academic qualifications|(?:academic |personal )?projects?|certifications?|certificates?|skills|technical skills|(?:work )?experience|interests|awards|summary|languages|achievements)\s*(?:[:|–-]\s*(.*)|$)", line, re.I)
        if heading:
            key = heading[1].lower()
            active = ("education" if key in ("education","academic qualifications") else
                      "projects" if "project" in key else "certifications" if key.startswith("certif") else None)
            line = heading[2] or ""
        if line and active and len(groups[active]) < 5:
            groups[active].append(line[:180])
    return groups


def compatibility(text, skills):
    """General, text-only rubric. No job or employer matching."""
    words = re.findall(r"\w+", text)
    if len(words) < 50 or len(set(w.lower() for w in words)) < 25:
        return None
    def heading(names):
        return bool(re.search(r"(?im)^[ \t]*(?:" + names + r")[ \t]*(?:$|[:|–-])", text))
    education = heading("education|academic qualifications|academic background|educational qualifications|education and training|academics")
    work = heading(r"(?:(?:work|professional|relevant) )?experience|(?:academic |personal |selected |technical )?projects?|internships?|employment history|work history")
    skill_section = heading("(?:(?:technical|core|professional|relevant|key) )?skills|technologies|technical expertise|tech stack|core competencies|skills and tools")
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    email = bool(re.search(r"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}", text))
    phone = any(9 <= len(re.sub(r"\D","",number)) <= 15
                for line in lines if not re.search(r"\b(?:student id|roll no|registration number)\b",line,re.I)
                for number in re.findall(r"(?<!\w)\+?\d[\d ().-]{7,}\d(?!\w)",line))
    impact = any(re.search(r"\b(?:built|created|improved|reduced|increased|managed|delivered|automated|served|tested|processed|developed|designed|achieved|saved)\b", line, re.I)
                 and re.search(r"\b(?!20\d\d\b)\d+(?:[.,]\d+)?(?:%|x\b|\s*(?:users?|hours?|clients?|records?|applications?|projects?|minutes?|seconds?|requests?|students?|tests?|ms|teams?|reports?|pages?|files?|customers?|rows?)\b)", line,re.I) for line in lines)
    rows = []
    def check(label, weight, passed, advice, important=True):
        rows.append(dict(label=label, possible=weight, points=weight if passed else 0,
                         advice="" if passed else advice, important=important))
    check("Readable text",15,"�" not in text and sum(c.isalpha() for c in text)/len(text)>.45,"Check extracted characters and export a searchable PDF with standard fonts.")
    check("Email",8,email,"Include a professional email address.")
    check("Phone",7,phone,"Check that your contact number is readable.")
    check("Standard headings",10,sum([education,work,skill_section])>=2,"Use separate headings such as Education, Skills and Projects.")
    check("Skills section",15,skill_section and bool(skills),"List skills you use under a Skills heading. Check spelling if terms were missed.")
    check("Education",10,education,"Label your academic background with an Education heading.")
    check("Experience or projects",15,work,"Add a Projects or Experience section describing your own contributions.")
    check("Line structure",5,len(lines)>=6 and max(map(len,lines))<=500,"Check line breaks in the preview and split long blocks into bullets.",False)
    check("Measurable actions",10,impact,"Where you have evidence, pair an action with its measurable outcome or scope.",False)
    check("Concise content",5,100<=len(words)<=1000,"Add detail on your contributions." if len(words)<100 else "Trim repeated details and prioritize recent relevant work.",False)
    return dict(score=sum(row["points"] for row in rows), rows=rows)
