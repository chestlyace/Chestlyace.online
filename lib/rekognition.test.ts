import { readFileSync, readdirSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Rekognition's client stood in for: no test calls AWS.

const sent: { region: string; command: string; input: unknown }[] = [];
let details: unknown[] = [];
vi.mock("@aws-sdk/client-rekognition", () => ({
  RekognitionClient: class {
    region: string;
    constructor({ region }: { region: string }) {
      this.region = region;
    }
    async send(command: { name: string; input: unknown }) {
      sent.push({
        region: this.region,
        command: command.name,
        input: command.input,
      });
      return { FaceDetails: details };
    }
  },
  DetectFacesCommand: class {
    name = "DetectFaces";
    constructor(readonly input: unknown) {}
  },
}));

const { faceFinder, noFaceAccess, rekognitionRegion } =
  await import("./rekognition");

beforeEach(() => {
  sent.length = 0;
  details = [];
});

describe("rekognitionRegion", () => {
  it("is its own, else Bedrock's, else none", () => {
    expect(rekognitionRegion({})).toBeNull();
    expect(rekognitionRegion({ BEDROCK_REGION: " " })).toBeNull();
    expect(rekognitionRegion({ BEDROCK_REGION: "eu-west-1" })).toBe(
      "eu-west-1",
    );
    expect(
      rekognitionRegion({
        BEDROCK_REGION: "eu-west-3",
        REKOGNITION_REGION: "us-east-1",
      }),
    ).toBe("us-east-1");
    expect(faceFinder({})).toBeNull();
  });
});

describe("faceFinder", () => {
  it("asks for the faces of the picture, and for no age, gender or emotion", async () => {
    const jpeg = new Uint8Array([1, 2, 3]);
    await faceFinder({ REKOGNITION_REGION: "us-east-1" })!(jpeg);
    expect(sent).toEqual([
      {
        region: "us-east-1",
        command: "DetectFaces",
        input: {
          Image: { Bytes: jpeg },
          Attributes: ["DEFAULT", "SMILE", "EYES_OPEN", "FACE_OCCLUDED"],
        },
      },
    ]);
  });

  it("reads each face it is sure of", async () => {
    const box = { Left: 0.1, Top: 0.2, Width: 0.3, Height: 0.4 };
    details = [
      {
        BoundingBox: box,
        Confidence: 99,
        Quality: { Sharpness: 80, Brightness: 50 },
        Smile: { Value: true },
        EyesOpen: { Value: false },
        FaceOccluded: { Value: true },
      },
      { BoundingBox: box, Confidence: 60 },
      { Confidence: 99 },
    ];
    expect(
      await faceFinder({ BEDROCK_REGION: "us-east-1" })!(new Uint8Array(1)),
    ).toEqual([
      {
        x: 0.1,
        y: 0.2,
        width: 0.3,
        height: 0.4,
        sharpness: 0.8,
        smiling: true,
        eyesOpen: false,
        covered: true,
      },
    ]);
  });
});

it("knows when AWS isn't set up from when a call only failed", () => {
  expect(noFaceAccess({ name: "AccessDeniedException" })).toBe(true);
  expect(noFaceAccess({ name: "CredentialsProviderError" })).toBe(true);
  expect(noFaceAccess({ name: "Error", code: "ENOTFOUND" })).toBe(true);
  expect(noFaceAccess({ name: "ThrottlingException" })).toBe(false);
  expect(noFaceAccess(undefined)).toBe(false);
});

it("uses nothing that recognises a person, anywhere in the code", () => {
  const files = ["lib", "app", "components"].flatMap((folder) =>
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((file) => file.isFile() && /\.tsx?$/.test(file.name))
      .map((file) => `${file.parentPath}/${file.name}`)
      .filter((file) => !file.endsWith(".test.ts")),
  );
  const uses = files.filter((file) =>
    readFileSync(file, "utf8").includes("@aws-sdk/client-rekognition"),
  );
  expect(uses).toEqual(["lib/rekognition.ts"]);
  expect(readFileSync("lib/rekognition.ts", "utf8")).not.toMatch(
    /CompareFaces|SearchFaces|IndexFaces|SearchUsers|Collection|RecognizeCelebrities|AGE_RANGE|GENDER|EMOTIONS|"ALL"/,
  );
});
