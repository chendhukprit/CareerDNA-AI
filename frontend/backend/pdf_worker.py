"""Read one resume from stdin. Never persist images or invoke external services."""
import io
import os
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree

MAX_TEXT = 200_000
MAX_EDGE = 2100
MAX_PIXELS = 16_000_000
ocr_used = False
skipped = False


def quality(text):
    return sum(c.isalnum() for c in text)


def recognize(image):
    global ocr_used, skipped
    from PIL import Image
    try:
        from tesserocr import PyTessBaseAPI, PSM
        engine = PyTessBaseAPI(path=sys.prefix, lang="eng", psm=PSM.AUTO)
    except (ImportError, RuntimeError, OSError):
        raise SystemExit(12)
    ocr_used = True
    with engine:
        if image.mode != "L":
            image = image.convert("L")
        if max(image.size) < 1200:
            factor = min(2, 1600 / max(image.size))
            image = image.resize(tuple(round(n * factor) for n in image.size), Image.Resampling.BICUBIC)
        engine.SetImageBytes(image.tobytes(), image.width, image.height, 1, image.width)
        text = engine.GetUTF8Text()
        if quality(text) < 12:
            engine.SetPageSegMode(PSM.SINGLE_BLOCK)
            retry = engine.GetUTF8Text()
            if quality(retry) > quality(text):
                text = retry
        if quality(text) < 6:
            skipped = True
            return ""
        return text


def picture(data, kind=None):
    from PIL import Image, ImageOps
    with Image.open(io.BytesIO(data), formats=("JPEG", "PNG")) as image:
        if kind and image.format != ("PNG" if kind == "png" else "JPEG"):
            raise ValueError
        if image.width * image.height > MAX_PIXELS or max(image.size) > 10000:
            raise SystemExit(11)
        image.draft("L", (1400, 1400))
        image.thumbnail((MAX_EDGE, MAX_EDGE))
        ImageOps.exif_transpose(image, in_place=True)
        if "A" in image.getbands() or "transparency" in image.info:
            rgba = image.convert("RGBA")
            image = Image.new("L", image.size, 255)
            image.paste(rgba.convert("L"), mask=rgba.getchannel("A"))
        return recognize(image)


def pdf_pages(data):
    from pypdf import PdfReader
    from pypdf.errors import PdfReadError
    try:
        reader = PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            raise SystemExit(10)
        count = len(reader.pages)
    except PdfReadError:
        reader = None
    doc = None
    try:
        if reader is None:
            import pypdfium2 as pdfium
            doc = pdfium.PdfDocument(data)
            count = len(doc)
        if count > 15:
            raise SystemExit(10)
        for index in range(count):
            try:
                native = reader.pages[index].extract_text() or "" if reader else ""
            except MemoryError:
                raise
            except Exception:
                native = ""
            if len(native) > MAX_TEXT:
                raise SystemExit(11)
            if quality(native) < 45 or native.count("\ufffd") > 3:
                if doc is None:
                    import pypdfium2 as pdfium
                    doc = pdfium.PdfDocument(data)
                page = doc[index]
                try:
                    scale = min(3, MAX_EDGE / max(page.get_size()))
                    bitmap = page.render(scale=scale, grayscale=True)
                    try:
                        scanned = recognize(bitmap.to_pil())
                    finally:
                        bitmap.close()
                finally:
                    page.close()
                # Keep short native text if rasterization did not recover more.
                if quality(scanned) > quality(native) + (12 if native.strip() else 0):
                    native = scanned
            yield native
    finally:
        if doc is not None:
            doc.close()


def word_parts(data):
    # Read Word paragraphs (including tables) without unpacking files or following links.
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        entries = archive.infolist()
        if len(entries) > 1000 or sum(i.file_size for i in entries) > 32 * 1024**2:
            raise SystemExit(11)
        names = archive.namelist()
        if "word/document.xml" not in names or "word/vbaProject.bin" in names:
            raise ValueError
        parts = sorted(n for n in names if re.fullmatch(r"word/header\d+\.xml", n))
        parts += ["word/document.xml"]
        parts += sorted(n for n in names if re.fullmatch(r"word/footer\d+\.xml", n))
        total = 0
        for name in parts:
            if archive.getinfo(name).file_size > 4 * 1024**2:
                raise SystemExit(11)
            xml = archive.read(name)
            if b"<!DOCTYPE" in xml.replace(b"\0", b""):
                raise ValueError
            lines = []
            for _, node in ElementTree.iterparse(io.BytesIO(xml)):
                tag = node.tag.split("}")[-1]
                if tag == "t":
                    lines.append(node.text or "")
                elif tag in ("p", "br", "cr", "tab"):
                    lines.append("\t" if tag == "tab" else "\n")
                node.clear()
            text = "".join(lines)
            total += quality(text)
            yield text
        if total < 45:
            for name in names:
                if re.fullmatch(r"word/media/[^/]+\.(?:png|jpe?g)", name, re.I):
                    if archive.getinfo(name).file_size > 5 * 1024**2:
                        raise SystemExit(11)
                    yield picture(archive.read(name))


def extract():
    if sys.platform.startswith("linux"):
        import resource
        memory = 300 * 1024**2
        resource.setrlimit(resource.RLIMIT_AS, (memory, memory))
        resource.setrlimit(resource.RLIMIT_CPU, (25, 26))
    os.environ["OMP_THREAD_LIMIT"] = "1"
    data = sys.stdin.buffer.read()
    kind = sys.argv[1]
    if kind == "pdf":
        chunks = pdf_pages(data)
    elif kind == "docx":
        chunks = word_parts(data)
    else:
        chunks = [picture(data, kind)]
    text = ""
    for part in chunks:
        text += part + "\n"
        if len(text) > MAX_TEXT:
            return 11
    if not quality(text):
        return 13
    sys.stdout.buffer.write(text.encode("utf-8", errors="replace"))
    return 21 if skipped else 20 if ocr_used else 0


if __name__ == "__main__":
    try:
        sys.exit(extract())
    except MemoryError:
        sys.exit(11)
    except Exception:
        sys.exit(14)
