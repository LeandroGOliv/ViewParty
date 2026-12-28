import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { checkRoom, requestAccess } from "./api.ts";
import { enterRoom } from "./session.ts";

const connect = vi.hoisted(() => vi.fn());
const isSupported = vi.hoisted(() => vi.fn());

vi.mock("livekit-client", () => ({
  Room: class {
    connect = connect;
  },
  isBrowserSupported: isSupported,
}));
vi.mock("./api.ts", () => ({ checkRoom: vi.fn(), requestAccess: vi.fn() }));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  connect.mockReset();
  isSupported.mockReturnValue(true);
  vi.mocked(requestAccess).mockResolvedValue({
    status: "allowed",
    url: "ws://livekit",
    token: "token",
    closesInSeconds: 60,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

it("connects with the access that the server gave", async () => {
  vi.spyOn(Date, "now").mockReturnValue(1000);
  const result = await enterRoom("abc", "Ana", "seat", "sofá");

  expect(result).toMatchObject({ status: "entered", closesAt: 61_000 });
  expect(requestAccess).toHaveBeenCalledWith("abc", "Ana", "seat", "sofá");
  expect(connect).toHaveBeenCalledWith("ws://livekit", "token");
});

it.each(["full", "gone", "invalid_nickname", "unavailable"] as const)(
  "does not connect when the server answers %s",
  async (status) => {
    vi.mocked(requestAccess).mockResolvedValue({ status });

    expect(await enterRoom("abc", "Ana", "seat")).toEqual({ status });
    expect(connect).not.toHaveBeenCalled();
  },
);

// LiveKit refuses without a reason that the browser can read.
it.each([
  [{ status: "open", participants: 6, full: true, locked: false }, "full"],
  [
    { status: "open", participants: 2, full: false, locked: false },
    "unavailable",
  ],
  [{ status: "gone" }, "gone"],
  [{ status: "unavailable" }, "unavailable"],
] as const)("asks why it was refused: %j", async (room, status) => {
  connect.mockRejectedValue(new Error("could not establish connection"));
  vi.mocked(checkRoom).mockResolvedValue(room);

  expect(await enterRoom("abc", "Ana", "seat")).toEqual({ status });
});

it("does not even ask for access without support in the browser", async () => {
  vi.mocked(requestAccess).mockClear();
  isSupported.mockReturnValue(false);

  expect(await enterRoom("abc", "Ana", "seat")).toEqual({
    status: "unsupported",
  });
  expect(requestAccess).not.toHaveBeenCalled();
});
