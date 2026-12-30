// Answers a request with a file. Used by the app's server and by scorecards on your phone.

import { open } from "node:fs/promises";
import { pipeline } from "node:stream/promises";

/**
 * Sends `file`, and says whether there was one to send. It's opened once, so what's checked is what's
 * sent. A file that can't be read, or a page that's closed half-way, ends this answer and nothing else.
 */
export async function sendFile(res, file, headers) {
  let handle;
  try {
    handle = await open(file);
  } catch {
    return false;
  }
  try {
    if (!(await handle.stat()).isFile()) return false;
    res.writeHead(200, headers);
    await pipeline(handle.createReadStream({ autoClose: false }), res);
  } catch (err) {
    if (err.code !== "ERR_STREAM_PREMATURE_CLOSE") console.error(`[error] ${err.message}`);
    res.destroy();
  } finally {
    await handle.close();
  }
  return true;
}
