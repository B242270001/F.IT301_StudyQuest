// TASK-02: /practice — MongoDB-ийн хичээлүүд (GET /api/courses/practice) + биелэлт % (GET /api/path/overview)
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PracticeCourses from "../task-02-quiz/PracticeCourses";

const user = { id: "U05", displayName: "Б. Тэмүүлэн", role: "STUDENT", token: "tok-test" };
const COURSES = [
  { id: "C01", title: "Веб систем ба технологи", description: "Веб", category: "WEB", totalUnits: 6 },
  { id: "C02", title: "Үйлдлийн систем", description: "OS", category: "OS", totalUnits: 4 },
];

function serve({ courses = COURSES, overview = [{ id: "C01", progress: 45 }], failCourses = false, failOverview = false } = {}) {
  const fetch = vi.fn(async (url) => {
    if (url === "/api/courses/practice") {
      return failCourses
        ? { ok: false, status: 500, json: async () => ({ message: "Серверийн алдаа" }) }
        : { ok: true, status: 200, json: async () => courses };
    }
    if (url === "/api/path/overview") {
      return failOverview
        ? { ok: false, status: 500, json: async () => ({ message: "x" }) }
        : { ok: true, status: 200, json: async () => overview };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const renderPage = () =>
  render(
    <MemoryRouter>
      <PracticeCourses user={user} />
    </MemoryRouter>,
  );

beforeEach(() => sessionStorage.setItem("studyquest.currentUser", JSON.stringify(user)));
afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe("TASK-02: PracticeCourses", () => {
  it("loads courses from the API (not mock files) and shows each course's progress", async () => {
    const fetch = serve();
    renderPage();

    expect(screen.getByTestId("practice-loading")).toBeInTheDocument();
    expect(await screen.findAllByTestId("practice-course-card")).toHaveLength(2);
    expect(screen.getByTestId("practice-progress-C01")).toHaveTextContent("45%");
    expect(screen.getByTestId("practice-progress-C02")).toHaveTextContent("0%");
    expect(fetch.mock.calls.map(([u]) => u).some((u) => u.startsWith("/mock/"))).toBe(false);
  });

  it("labels the button by progress: continue vs start", async () => {
    serve();
    renderPage();
    const buttons = await screen.findAllByTestId("practice-continue");
    expect(buttons[0]).toHaveTextContent("Үргэлжлүүлэх");
    expect(buttons[1]).toHaveTextContent("Эхлэх");
    expect(buttons[0].getAttribute("href")).toBe("/practice/C01");
  });

  it("still shows the courses when progress cannot be loaded", async () => {
    serve({ failOverview: true });
    renderPage();
    expect(await screen.findAllByTestId("practice-course-card")).toHaveLength(2);
    expect(screen.getByTestId("practice-progress-C01")).toHaveTextContent("0%");
  });

  it("shows an error with retry when the course list fails", async () => {
    serve({ failCourses: true });
    renderPage();
    expect(await screen.findByTestId("practice-error")).toHaveTextContent("Серверийн алдаа");
    serve();
    fireEvent.click(screen.getByTestId("practice-retry-btn"));
    expect(await screen.findAllByTestId("practice-course-card")).toHaveLength(2);
  });

  it("shows the empty state when there are no courses", async () => {
    serve({ courses: [] });
    renderPage();
    expect(await screen.findByTestId("practice-empty")).toBeInTheDocument();
  });
});
