"""Read one PDF from stdin. Only extracted text goes to stdout."""
import io
import sys


def extract():
    if sys.platform.startswith("linux"):
        import resource
        memory = 256 * 1024 * 1024
        resource.setrlimit(resource.RLIMIT_AS, (memory, memory))
        resource.setrlimit(resource.RLIMIT_CPU, (6, 7))

    from pypdf import PdfReader
    reader = PdfReader(io.BytesIO(sys.stdin.buffer.read()))
    if reader.is_encrypted or len(reader.pages) > 15:
        return 10
    text = ""
    for page in reader.pages:
        text += (page.extract_text() or "") + "\n"
        if len(text) > 200_000:
            return 11
    sys.stdout.buffer.write(text.encode("utf-8", errors="replace"))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(extract())
    except MemoryError:
        sys.exit(11)
