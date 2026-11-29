
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";

const MAX_FILES = 8;
const MAX_FILE_SIZE = 8 * 1024 * 1024;

const allowedTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request) {
  try {
    const authorization = request.headers.get("authorization");
    const token = authorization?.startsWith("Bearer ")
      ? authorization.slice(7)
      : "";

    if (!token) {
      return NextResponse.json(
        { error: "Please log in before uploading photos." },
        { status: 401 }
      );
    }

    const supabaseUrl = process.env.SUPABASE_URL;
    const secretKey = process.env.SUPABASE_SECRET_KEY;

    if (!supabaseUrl || !secretKey) {
      return NextResponse.json(
        { error: "Server storage configuration is missing." },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, secretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data: userData, error: authError } =
      await supabase.auth.getUser(token);

    if (authError || !userData.user) {
      return NextResponse.json(
        { error: "Your session is invalid. Please log in again." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const files = formData.getAll("photos");

    if (files.length < 1 || files.length > MAX_FILES) {
      return NextResponse.json(
        { error: "Please upload between 1 and 8 photos." },
        { status: 400 }
      );
    }

    for (const file of files) {
      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "Invalid photo upload." },
          { status: 400 }
        );
      }

      if (!allowedTypes[file.type]) {
        return NextResponse.json(
          { error: "Only JPG, PNG and WebP photos are allowed." },
          { status: 400 }
        );
      }

      if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: "Each photo must be smaller than or equal to 8 MB." },
          { status: 400 }
        );
      }
    }

    const imageUrls: string[] = [];

    for (const file of files as File[]) {
      const extension = allowedTypes[file.type];
      const path = `${userData.user.id}/${randomUUID()}.${extension}`;
      const buffer = Buffer.from(await file.arrayBuffer());

      const { error: uploadError } = await supabase.storage
        .from("asset-photos")
        .upload(path, buffer, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        return NextResponse.json(
          { error: `Photo upload failed: ${uploadError.message}` },
          { status: 500 }
        );
      }

      const { data: publicData } = supabase.storage
        .from("asset-photos")
        .getPublicUrl(path);

      imageUrls.push(publicData.publicUrl);
    }

    return NextResponse.json({ imageUrls }, { status: 200 });
  } catch (error) {
    console.error("Listing photo upload error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred while uploading photos." },
      { status: 500 }
    );
  }
}
