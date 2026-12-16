"""Receive a user-triggered course table on loopback and update the preview."""
import argparse
import json
import re
from datetime import datetime
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("preview", type=Path)
args = parser.parse_args()

class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/courses" or self.headers.get_content_type() != "application/json":
            self.send_error(404)
            return
        try:
            size = int(self.headers["Content-Length"])
            if not 0 < size <= 2_000_000:
                raise ValueError()
            payload = json.loads(self.rfile.read(size))
            semester = payload["semester"]
            start, end, total = (payload[key] for key in ("start", "end", "total"))
            if not re.fullmatch(r"[0-9]+", semester) or not 1 <= start <= end <= total:
                raise ValueError()
            header, *records = payload["table"]
            if len(records) != end - start + 1:
                raise ValueError()
            aliases = [
                ("课程代码", "课程号", "课程编号"),
                ("课程名称", "课程名"),
                ("开课院系", "开课单位", "开课学院"),
                ("人数上限", "容量", "教学班容量", "限选人数"),
                ("已选人数", "选课人数", "预选人数"),
            ]
            headers = [re.sub(r"\s+", "", cell) for cell in header]
            positions = [next(headers.index(name) for name in names if name in headers)
                         for names in aliases]
            optional = ("教学班", "学分", "授课教师", "时间地点", "教学班名称", "教务记录ID")
            extra = [headers.index(name) if name in headers else None for name in optional]
            courses = [[semester, *(row[index] for index in positions),
                        *(row[index] if index is not None else "" for index in extra)]
                       for row in records]
            if any(row[11] and not re.fullmatch(r"[0-9]+", row[11]) for row in courses):
                raise ValueError()
            if not courses or any(not all(row[1:6]) or
                                  not all(re.fullmatch(r"[0-9]{1,9}", count) for count in row[4:6])
                                  for row in courses):
                raise ValueError()
        except (ValueError, TypeError, KeyError, IndexError, StopIteration):
            self.send_error(422, "Unexpected course table")
            return

        target = args.preview / "data/course-snapshot.json"
        target.parent.mkdir(parents=True, exist_ok=True)
        staging = target.parent.parent.with_name(args.preview.name + "-course-staging.json")
        previous = json.loads(staging.read_text(encoding="utf-8")) if staging.exists() else {}
        batches = previous.get("batches", {})
        term = batches.get(semester, {})
        if start == 1 or term.get("total") != total:
            term = {"total": total, "pages": {}}
        term["pages"][str(start)] = courses
        batches[semester] = term

        merged = []
        totals = {}
        for key, batch in batches.items():
            expected = 1
            records = []
            for offset, page in sorted(batch["pages"].items(), key=lambda item: int(item[0])):
                if int(offset) != expected:
                    break
                records.extend(page)
                expected += len(page)
            if len(records) == batch["total"] and len({(row[11] if len(row) > 11 and row[11] else row[6]) for row in records if row[6]}) == len(records):
                totals[key] = batch["total"]
                merged.extend(records)

        staging_pending = staging.with_suffix(".tmp")
        staging_pending.write_text(json.dumps({"batches": batches}, ensure_ascii=False), encoding="utf-8")
        staging_pending.replace(staging)
        if len(totals) != 2:
            self.send_response(204)
            self.end_headers()
            return
        pending = target.with_suffix(".tmp")
        pending.write_text(json.dumps({
            "capturedAt": datetime.now().astimezone().isoformat(),
            "countLabel": headers[positions[-1]],
            "partial": len(totals) != 2,
            "termTotals": totals,
            "courses": merged if len(totals) == 2 else []
        }, ensure_ascii=False), encoding="utf-8")
        pending.replace(target)
        staging.unlink()
        self.send_response(204)
        self.end_headers()

HTTPServer(("127.0.0.1", 1315), Handler).serve_forever()
