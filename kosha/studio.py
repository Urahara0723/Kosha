"""Local creator tool for making a dubbed, single-narrator Kosha demo."""
import argparse
from pathlib import Path
import re
from urllib.parse import urlsplit
from urllib.request import Request, build_opener
from .intent import NoRedirect, ROOT
from .sarvam_tools import sdk, ONCE


def signed_request(url, data=None):
    parts = urlsplit(url or "")
    host = parts.hostname or ""
    if parts.scheme != "https" or not (host == "api.sarvam.ai" or host.endswith(".blob.core.windows.net")):
        raise ValueError("Unexpected media storage host.")
    headers = {"Content-Type":"video/mp4", "x-ms-blob-type":"BlockBlob"} if data else {}
    req = Request(url, data=data, method="PUT" if data else "GET", headers=headers)
    return build_opener(NoRedirect).open(req, timeout=90)


def submit(source, target, voice):
    if not source.is_file() or not 0 < source.stat().st_size <= 50_000_000 or source.suffix.lower() != ".mp4":
        raise ValueError("Use a narrated MP4 under 50 MB.")
    with sdk() as client:
        job = client.dubbing.create(source_language_code="en-IN", target_language_codes=[target],
            export_options=["video","srt"], voice_cloning=False, voice_id=voice,
            num_speakers=1, editor_flow=False, job_name="Kosha demo", request_options=ONCE).data
        with signed_request(job.upload_url, source.read_bytes()):
            pass
        client.dubbing.start(job_id=job.job_id, request_options=ONCE)
        return job.job_id


def collect(job_id):
    if not re.fullmatch(r"[\w-]+",job_id):
        raise ValueError("Invalid job ID.")
    folder = ROOT / ".local" / "studio" / job_id
    with sdk() as client:
        exports = client.dubbing.get_export_status(job_id=job_id, request_options=ONCE).data.exports
        for item in exports:
            if item.status != "completed" or item.export_type not in ("video","srt"):
                continue
            if not re.fullmatch(r"[a-zA-Z-]+",item.target_language):
                continue
            folder.mkdir(parents=True,exist_ok=True)
            dest = folder / (item.target_language + (".mp4" if item.export_type == "video" else ".srt"))
            if not dest.exists():
                with signed_request(item.download_url) as response:
                    content = response.read(100_000_001)
                if not 0 < len(content) <= 100_000_000:
                    raise ValueError("Unexpected export size.")
                dest.write_bytes(content)
            yield dest


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--collect")
    parser.add_argument("--video", type=Path)
    parser.add_argument("--target")
    parser.add_argument("--voice", help="Content Studio preset voice ID")
    parser.add_argument("--submit-paid", action="store_true")
    args=parser.parse_args()
    try:
        if args.collect:
            print(*list(collect(args.collect)) or ["No exports ready. Check the job in Content Studio."],sep="\n")
        elif args.video and args.voice and args.target and args.submit_paid:
            print("Submitted. Retrieve with python -m kosha.studio --collect",submit(args.video,args.target,args.voice))
        else:
            parser.error("Supply --video, --target, --voice and --submit-paid or use --collect JOB_ID.")
    except Exception as exc:
        parser.exit(1, "Studio request failed ("+type(exc).__name__+"). Check dashboard before retrying.\n")
