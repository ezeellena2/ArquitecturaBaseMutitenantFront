/** El tipo que falta se deduce de la extensión y uno informado nunca se cambia. */
import { expect, it } from "vitest";
import { typedVideo, videoAccept } from "./videoFile";

it("ofrece solo los formatos que admite el servidor", () => {
  expect(videoAccept(["video/mp4"])).toBe("video/mp4,.mp4");
  expect(videoAccept(["video/mp4", "video/quicktime", "video/webm"])).toBe("video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm");
});

it.each([["Clip.MOV", "", "video/quicktime"], ["a.webm", "", "video/webm"], ["a.mov", "video/mp4", "video/mp4"], ["a.avi", "", ""], ["sin", "", ""]])(
  "%s con tipo «%s» se toma como «%s»", (name, type, expected) => {
    const file = typedVideo(new File(["x"], name, { type }));
    expect([file.name, file.type, file.size]).toEqual([name, expected, 1]);
  });
