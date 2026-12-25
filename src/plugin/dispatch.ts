/// <reference types="@figma/plugin-typings" />
import { BridgeRequest, BridgeResponse, Operation, OPERATIONS, ErrorCode, BATCH_CHUNK_SIZE } from "../shared/protocol.js";
import { makeContext } from "./context.js";
import { toBridgeError, err } from "./errors.js";
import { HANDLERS, Handler } from "./handlers/registry.js";

export async function dispatchRequest(
  req: BridgeRequest,
  emitProgress: (done: number, total: number, note?: string) => void,
): Promise<BridgeResponse> {
  const ctx = makeContext(req.params ?? {}, emitProgress);

  if (!isOperation(req.op)) {
    return {
      id: req.id,
      ok: false,
      error: {
        code: ErrorCode.UNSUPPORTED_OPERATION,
        message: `Unknown operation "${String(req.op)}".`,
        hint: `Supported operations: ${OPERATIONS.join(", ")}.`,
      },
    };
  }

  try {
    let result: unknown;
    if (req.op === "batch") {
      result = await runBatch(req, ctx.progress);
    } else {
      const handler: Handler = HANDLERS[req.op];
      result = await handler(ctx);
    }
    const res: BridgeResponse = { id: req.id, ok: true, result };
    if (ctx.warnings.length > 0) res.warnings = ctx.warnings;
    return res;
  } catch (e) {
    const res: BridgeResponse = {
      id: req.id,
      ok: false,
      error: toBridgeError(e),
    };
    if (ctx.warnings.length > 0) res.warnings = ctx.warnings;
    return res;
  }
}

export function isOperation(op: unknown): op is Operation {
  return typeof op === "string" && (OPERATIONS as readonly string[]).includes(op);
}

interface BatchItem {
  op: Operation;
  params: Record<string, unknown>;
}
interface BatchResult {
  ok: boolean;
  result?: unknown;
  error?: { code: ErrorCode; message: string; hint?: string };
  warnings?: string[];
}

/**
 * batch: sequential execution with per-item try/catch, partial commit, and a
 * progress ping at every BATCH_CHUNK_SIZE boundary + at completion of each
 * chunk. Returns per-index {ok, result|error}.
 */
async function runBatch(
  req: BridgeRequest,
  progress: (done: number, total: number, note?: string) => void,
): Promise<{ items: BatchResult[]; okCount: number; failCount: number }> {
  const rawItems = (req.params?.items ?? req.params?.ops) as unknown;
  if (!Array.isArray(rawItems)) {
    throw err(
      ErrorCode.INVALID_PARAMS,
      "batch requires an items[] array of { op, params }.",
    );
  }
  const items = rawItems as BatchItem[];
  const results: BatchResult[] = [];
  let okCount = 0;
  let failCount = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];

    try {
      // Everything that touches `item` stays INSIDE the per-item try: a
      // malformed entry (null, a bare string) must fail this index and no
      // more — thrown outside, it would sink the batch and every result
      // already collected, and partial commit is the point of the op.
      if (!item || typeof item !== "object") {
        throw err(
          ErrorCode.INVALID_PARAMS,
          `Batch item ${i} is not an { op, params } object.`,
        );
      }
      const subCtx = makeContext(
        item.params && typeof item.params === "object" ? item.params : {},
        progress,
      );

      if (!isOperation(item.op)) {
        throw err(
          ErrorCode.UNSUPPORTED_OPERATION,
          `Unknown operation "${String(item.op)}" at batch index ${i}.`,
        );
      }
      if (item.op === "batch") {
        throw err(ErrorCode.INVALID_PARAMS, "Nested batch is not allowed.");
      }
      const handler = HANDLERS[item.op];
      const result = await handler(subCtx);
      const r: BatchResult = { ok: true, result };
      if (subCtx.warnings.length > 0) r.warnings = subCtx.warnings;
      results.push(r);
      okCount++;
    } catch (e) {
      results.push({ ok: false, error: toBridgeError(e) });
      failCount++;
    }

    // progress at each chunk boundary and at the very end of a chunk.
    if ((i + 1) % BATCH_CHUNK_SIZE === 0 || i === items.length - 1) {
      progress(i + 1, items.length, `batch ${i + 1}/${items.length}`);
    }
  }

  return { items: results, okCount, failCount };
}

