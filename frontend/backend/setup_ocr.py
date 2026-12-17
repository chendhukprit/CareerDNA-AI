"""Install and verify English OCR data once at build time, never during upload."""
from hashlib import sha256
from pathlib import Path
import sys
import urllib.request
import tesserocr

target = Path(sys.prefix) / "eng.traineddata"
expected = "7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2"
if not target.exists():
    url = "https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/eng.traineddata"
    with urllib.request.urlopen(url, timeout=60) as response:
        data = response.read(5 * 1024**2)
    if sha256(data).hexdigest() != expected:
        raise RuntimeError("Unexpected OCR language data")
    target.write_bytes(data)
if sha256(target.read_bytes()).hexdigest() != expected:
    raise RuntimeError("Installed OCR language data failed verification")
with tesserocr.PyTessBaseAPI(path=sys.prefix, lang="eng"):
    print("English OCR ready")
