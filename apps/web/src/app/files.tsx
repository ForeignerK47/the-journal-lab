import { useEffect, useState } from "react";
import type { DB } from "../lib/cloud";
import { checked } from "../lib/cloud";
export function Files({ db, path }: { db: DB; path: string }) {
  const [names, set] = useState<string[]>([]),
    [url, view] = useState(""),
    [message, msg] = useState("");
  const bucket = db.storage.from("screens");
  useEffect(() => {
    bucket
      .list(path)
      .then((r) => (r.error ? msg(r.error.message) : set(r.data.map((o) => o.name))));
  }, [path]);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return (
    <article className="panel">
      <h2>Private attachments</h2>
      {message}
      {!names.length && <p>No images found.</p>}
      {names.map((n) => (
        <div className="item" key={n}>
          <button
            onClick={async () => {
              try {
                view(URL.createObjectURL(checked(await bucket.download(path + "/" + n))));
              } catch (e: any) {
                msg(e.message);
              }
            }}
          >
            {n}
          </button>
          <button
            onClick={async () => {
              if (confirm("Permanently remove this image?")) {
                const r = await bucket.remove([path + "/" + n]);
                if (r.error) msg(r.error.message);
                else {
                  set(names.filter((s) => s !== n));
                  view("");
                }
              }
            }}
          >
            Remove
          </button>
        </div>
      ))}
      {url && (
        <>
          <a href={url} download="chart.webp">
            Download
          </a>
          <img
            alt="Chart attachment"
            onClick={(e) => e.currentTarget.requestFullscreen?.()}
            style={{ width: "100%" }}
            src={url}
          />
        </>
      )}
    </article>
  );
}
