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



def compatibility(text, skills, ocr=False, partial=False):
    """Versioned text-only rubric. Each failed subcheck explains its own deduction."""
    words = re.findall(r"\w+", text.lower())
    if len(words) < 35 or len(set(words)) < 20:
        return None
    lines = [s.strip(" \t\u2022-") for s in text.splitlines() if s.strip()]
    unique = list(dict.fromkeys(" ".join(s.lower().split()) for s in lines if s))
    duplicates = len([s for s in lines if s]) - len(unique)
    damaged = sum(c == "\ufffd" or (not c.isprintable() and not c.isspace()) for c in text)
    long_lines = sum(len(s)>170 for s in lines)
    def heading(pattern):
        return bool(re.search(r"(?im)^[ \t]*(?:"+pattern+r")\s*(?:[:|\u2013-]|$)",text))
    study = heading("education|academic qualifications|academics|educational background")
    work = heading("(?:(?:work|professional|relevant) )?experience|(?:academic |personal |technical )?projects?|internships?|employment history|coursework")
    skill = heading("(?:(?:technical|core|key|professional) )?skills|technologies|technical expertise|tech stack|competencies")
    degree = bool(re.search(r"\b(?:bachelor|master|diploma|b\.?\s?(?:tech|sc|ca|com|e\b)|m\.?\s?(?:tech|sc|ca)|phd|degree|university|college|school)\b",text,re.I))
    cert = bool(re.search(r"(?im)^(?:.*\bcertified\b.+|(?:certifications?|certificates?)\s*[:\n]\s*\w.{6,})",text))
    email = bool(re.search(r"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}", text))
    phone = any(9 <= len(re.sub(r"\D","",n)) <= 15 for s in lines
                if not re.search(r"student id|roll no|registration number",s,re.I)
                for n in re.findall(r"(?<!\w)\+?\d[\d ().-]{7,}\d(?!\w)",s))
    action = re.compile(r"\b(built|designed|implemented|created|developed|launched|led|managed|analy[zs]ed|delivered|published|integrated|optimized|automated|tested|improved|reduced|increased|saved|served|processed|deployed|trained|maintained|wrote|evaluated|coordinated|researched|presented|organized|resolved|conducted|mentored|produced)\b")
    metric = re.compile(r"\b(?!20\d\d\b)\d+(?:[.,]\d+)?\s*(?:%|x\b|(?:percent(?:age points)?|users?|hours?|clients?|records?|applications?|projects?|minutes?|seconds?|requests?|students?|tests?|ms|teams?|transactions?|samples?|customers?|people|reports?|files?|days?|pages?|datasets?)\b)")
    # Lists and repeated words are not evidence of applying a technology.
    def contribution(line):
        terms = re.findall(r"[a-z0-9+#]+", line)
        return (action.search(line) and len(terms) >= 5 and len(set(terms)) >= 5
                and not any(line.count(sep) >= 3 for sep in (",", "|", ";"))
                and not re.search(r"\b(\w+)(?:\s+\1){2,}\b", line))
    examples = [s for s in unique if contribution(s)]
    measured = [s for s in examples if metric.search(s)]
    outcomes = [s for s in measured if re.search(r"\b(reduced|increased|improved|saved|cut|grew|lowered|faster|from|by|achieved)\b",s)]
    vague = sum(bool(re.match(r"(?:i )?(?:worked on|helped|assisted|responsible for|involved in|familiar with)\b",s)) and not action.search(s) for s in unique)
    applied = detect_skills("\n".join(examples))
    applied = [name for name in applied if name in skills]
    repeated = [name for name,rx in _PATTERNS if name in skills and
                (len(rx.findall(text))>max(5,len(words)//25) or any(len(rx.findall(s))>=4 for s in unique))]
    applied = [name for name in applied if name not in repeated]
    doubled = len(re.findall(r"\b([a-z]{2,})\s+\1\b", text.lower()))
    rows = []
    def add(label, checks):
        possible = sum(weight for weight,_,_ in checks)
        missed = [(weight,msg) for weight,passed,msg in checks if not passed]
        rows.append(dict(label=label,possible=possible,points=possible-sum(n for n,_ in missed),
                         advice=" ".join(f"-{n} {msg}" for n,msg in missed),
                         important=sum(n for n,_ in missed)>=4))
    add("Readability and parsing",[
        (5,not damaged,f"{damaged} damaged characters. Export with embedded fonts."),
        (5,len(set(words))>=40,f"Only {len(set(words))} distinct words. Check extraction and supply specific details."),
        (5,not partial and sum(c.isalpha() for c in text)/len(text)>.45,
         "A page was unclear or text contains mostly symbols. Review the preview.")])
    add("Formatting and structure",[
        (4,len(lines)>=6,f"Only {len(lines)} lines detected. Separate headings and bullets."),
        (3,not long_lines,f"{long_lines} lines exceed 170 characters. Split dense paragraphs."),
        (3,sum((skill,study,work))>=2,"Fewer than two standard headings found. Use Skills, Education or Projects.")])
    add("Essential sections",[
        (3,skill,"No clear skills heading. Label your technical skills."),
        (4,work,"No clear projects, coursework or experience heading. Add one that applies."),
        (3,study,"No education heading. Label your academic background.")])
    breadth = len(set(skills) - set(repeated))
    add("Skills and keyword quality",[
        (min(8,2*breadth),True,""),
        (max(0,8-2*breadth),breadth>=4,f"{breadth} recognized skills without excessive repetition. Name relevant tools you actually used."),
        (4,len(applied)>=1,"No clear skill use in a specific action statement. Explain how you used a tool."),
        (4,len(applied)>=2,"Fewer than two skills tied to actions. Link tools to concrete tasks."),
        (4,bool(skills) and not repeated,("Excessive repetition of "+", ".join(repeated[:5])+". Remove keyword lists and duplicates.") if repeated else "No recognizable skill evidence.")])
    add("Experience and projects",[
        (6,bool(examples),"No concrete action of five or more words. Describe your contribution to a project or internship."),
        (5,len(examples)>=2,f"{len(examples)} distinct action statements. Describe another contribution if applicable."),
        (4,any(len(s.split())>=9 for s in examples),"No detailed action statement found. Include the problem, method and result.")])
    add("Measurable achievements",[
        (6,bool(measured),"No action with a number and unit. Include verified scope such as records processed."),
        (5,bool(outcomes),"No quantified change found. Give a measured outcome if available."),
        (4,len(measured)>=2,f"{len(measured)} quantified actions found. Support another result only if documented.")])
    add("Education and certifications",[
        (3,degree or cert,"No recognized qualification. Name your course or credential."),
        (2,cert or (degree and bool(re.search(r"\b(?:19|20)\d{2}\b",text))),"No credential or dated education signal found. Add an accurate graduation year or certification.")])
    add("Grammar and content quality",[
        (2,not duplicates,f"{duplicates} repeated lines. Remove duplicates."),
        (1,not doubled,f"{doubled} repeated word pairs. Proofread the text."),
        (1,not vague,f"{vague} vague statements. Replace 'helped' or 'worked on' with your specific contribution."),
        (1,80<=len(words)<=1000,f"{len(words)} words. Review the level of detail and remove filler.")])
    add("Contact information",[(3,email,"No readable email. Include a professional address."),
                                (2,phone,"No readable phone number. Check the digits and spacing.")])
    return dict(version=2,score=sum(row["points"] for row in rows),rows=rows,
                ocr=ocr,partial=partial,applied=applied)
