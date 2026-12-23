/** The host of the files and the two cities' live services, imitated. Each request is led here under the name it asked for. */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import { DATES, FILES } from "./samples.ts";

export const PUBLISHED = "garbage.yukai.dev";
export const NEW_TAIPEI = "data.ntpc.gov.tw";
export const TAICHUNG = "newdatacenter.taichung.gov.tw";

export interface Heard {
  method: string;
  host: string;
  path: string;
  headers: IncomingMessage["headers"];
}
export interface Instead {
  status?: number;
  headers?: Record<string, string>;
  body?: string;
}

export class FakeHosts {
  files: Record<string, string> = { ...FILES };
  dates: Record<string, unknown> = structuredClone(DATES);
  modified = "Mon, 21 Dec 2026 02:10:12 GMT";
  trucks: Record<string, object[]> = { [NEW_TAIPEI]: [], [TAICHUNG]: [] };
  heard: Heard[] = [];
  /** Another answer than the usual, for the tests of what goes wrong */
  instead: (heard: Heard) => Instead | "hang up" | undefined | Promise<Instead | "hang up" | undefined> = () => undefined;
  private server: Server | undefined;
  url = "";

  /** What was asked for, without the host of the files */
  get asked(): string[] {
    return this.heard.map((h) => (h.host === PUBLISHED ? h.path.slice(1).replace(/\.json$/, "").replace(/-?trash-collection-points$/, "") || "taipei" : h.host));
  }

  async start(): Promise<this> {
    this.server = createServer(this.handle).listen(0, "127.0.0.1");
    await new Promise((done) => this.server!.once("listening", done));
    this.url = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
    return this;
  }
  stop(): void {
    this.server?.close();
    this.server?.closeAllConnections();
  }

  handle = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const heard: Heard = { method: String(req.method), host: String(req.headers["x-meant-for"] ?? req.headers.host), path: String(req.url), headers: req.headers };
    this.heard.push(heard);
    const other = await this.instead(heard);
    if (other === "hang up") return void req.socket.destroy();
    const { status = 200, headers = {}, body = "" } = other ?? this.usual(heard);
    const packed = /\bgzip\b/.test(String(req.headers["accept-encoding"]));
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...(packed && { "Content-Encoding": "gzip" }), ...headers }).end(packed ? gzipSync(body) : body);
  };

  private usual({ host, path, method }: Heard): Instead {
    if (method !== "GET") return { status: 405 };
    if (host === PUBLISHED) {
      const name = /^\/([\w-]+)\.json$/.exec(path)?.[1] ?? "";
      const body = name === "data-meta" ? JSON.stringify(this.dates, null, 2) : this.files[name];
      return body === undefined ? { status: 404, body: "<!doctype html>" } : { headers: { "Last-Modified": this.modified, ETag: 'W/"6b288a84"', "Cache-Control": "max-age=600" }, body };
    }
    if (host === NEW_TAIPEI && path === "/api/datasets/28ab4122-60e1-4065-98e5-abccb69aaca6/json?page=0&size=5000") return { body: JSON.stringify(this.trucks[host]) };
    if (host === TAICHUNG && path === "/api/v1/no-auth/resource.download?rid=c923ad20-2ec6-43b9-b3ab-54527e99f7bc") return { body: JSON.stringify(this.trucks[host]) };
    return { status: 404 };
  }
}
