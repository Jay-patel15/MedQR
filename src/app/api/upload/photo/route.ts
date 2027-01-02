import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/local-auth";
import { IS_SERVERLESS_RUNTIME } from "@/lib/local-store";

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }
    const ext = MIME_TO_EXT[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Only JPG, PNG, or WebP images are allowed." },
        { status: 400 }
      );
    }
    if (file.size > 2 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File must be smaller than 2 MB." },
        { status: 400 }
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const dataUrl = `data:${file.type};base64,${bytes.toString("base64")}`;

    if (IS_SERVERLESS_RUNTIME) {
      return NextResponse.json({ url: dataUrl });
    }

    const safeUserDir = user.id.replace(/[^a-zA-Z0-9_-]/g, "");
    const uploadDir = path.join(process.cwd(), "public", "uploads", safeUserDir);
    const filename = `pharmacist-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;

    try {
      await fs.mkdir(uploadDir, { recursive: true });
      await fs.writeFile(path.join(uploadDir, filename), bytes);
      return NextResponse.json({ url: `/uploads/${safeUserDir}/${filename}` });
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === "EROFS" || code === "EACCES" || code === "EPERM") {
        return NextResponse.json({ url: dataUrl });
      }
      throw err;
    }
  } catch {
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}
