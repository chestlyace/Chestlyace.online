import {
  DetectFacesCommand,
  RekognitionClient,
  type Attribute,
  type FaceDetail,
} from "@aws-sdk/client-rekognition";

// Finding faces with Amazon Rekognition (D101, docs/content-schema.md §5b): where the
// faces in a picture are, never whose they are. `DetectFaces` is the only operation used,
// and the server's AWS permission allows no other (docs/hosting.md §4d). It signs in as
// Bedrock does, with the EC2 instance's IAM role.

type Env = Record<string, string | undefined>;

/** A face: its box as shares of the picture, and how well it shows. */
export type Face = {
  x: number;
  y: number;
  width: number;
  height: number;
  /** 0 to 1. */
  sharpness: number;
  smiling: boolean;
  eyesOpen: boolean;
  covered: boolean;
};

/** The faces in one JPEG, the largest 100 at most. Throws when the call itself fails. */
export type FindFaces = (
  jpeg: Uint8Array,
  signal?: AbortSignal,
) => Promise<Face[]>;

/** The most a picture sent as bytes may weigh. */
export const MAX_FACE_BYTES = 5 * 1024 * 1024;

/** Asked for by name: never age, gender or emotions. */
const ASKED: Attribute[] = ["DEFAULT", "SMILE", "EYES_OPEN", "FACE_OCCLUDED"];

/** How sure Rekognition must be that it is a face, out of 100. */
const SURE = 90;

/** The AWS region to find faces in, or null: finding faces is then off. */
export function rekognitionRegion(env: Env): string | null {
  return env.REKOGNITION_REGION?.trim() || env.BEDROCK_REGION?.trim() || null;
}

const faceOf = (found: FaceDetail): Face | null => {
  const box = found.BoundingBox;
  if (!box?.Width || !box.Height || (found.Confidence ?? 0) < SURE) return null;
  return {
    x: box.Left ?? 0,
    y: box.Top ?? 0,
    width: box.Width,
    height: box.Height,
    sharpness: (found.Quality?.Sharpness ?? 0) / 100,
    smiling: found.Smile?.Value === true,
    eyesOpen: found.EyesOpen?.Value !== false,
    covered: found.FaceOccluded?.Value === true,
  };
};

const clients = new Map<string, RekognitionClient>();

/** Rekognition, or null when no region is set. */
export function faceFinder(env: Env): FindFaces | null {
  const region = rekognitionRegion(env);
  if (!region) return null;
  return async (jpeg, signal) => {
    let client = clients.get(region);
    if (!client) {
      client = new RekognitionClient({ region });
      clients.set(region, client);
    }
    const answer = await client.send(
      new DetectFacesCommand({ Image: { Bytes: jpeg }, Attributes: ASKED }),
      { abortSignal: signal },
    );
    return (answer.FaceDetails ?? [])
      .map(faceOf)
      .filter((face) => face !== null);
  };
}

const NO_ACCESS = new Set([
  "AccessDeniedException",
  "CredentialsProviderError",
  "UnrecognizedClientException",
  "InvalidSignatureException",
  // A region without Rekognition has no such address.
  "ENOTFOUND",
]);

/** Whether a failed call means that AWS isn't set up, so trying again won't help. */
export function noFaceAccess(error: unknown): boolean {
  const { name, code } = (error ?? {}) as { name?: string; code?: string };
  return NO_ACCESS.has(name ?? "") || NO_ACCESS.has(code ?? "");
}
