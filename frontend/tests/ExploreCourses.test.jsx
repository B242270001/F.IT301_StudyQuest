import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ExploreCourses from "../task-05-explore/ExploreCourses";

// Navbar-ын тусдаа тест байгаа тул энд хөнгөн stub ашиглана
vi.mock("../components/Navbar", () => ({ default: () => null }));

const PROGRESS_KEY = "studyquest.topicProgress";
const student = { id: "S01", role: "STUDENT", name: "Тэмүүлэн" };

const COURSES = [
  { id: "C01", title: "Веб систем ба технологи", description: "Вебийн үндэс.", category: "WEB", topicCount: 6, lectureCount: 6 },
  { id: "C02", title: "Үйлдлийн систем", description: "OS-ийн үндэс.", category: "OS", topicCount: 3, lectureCount: 0 },
  { id: "C03", title: "Өгөгдлийн сан", description: "SQL, NoSQL.", category: "DATABASE", topicCount: 2, lectureCount: 0 },
];

const webTopics = ["Client-Server архитектур", "HTTP Request ба Response", "HTML Бүтэц", "JavaScript Events", "React Components", "Props ба State"]
  .map((title, i) => ({
    id: `TP0${i + 1}`,
    courseId: "C01",
    title,
    order: i + 1,
    lectures: [{ id: `L0${i + 1}`, title, summary: "Хураангуй текст." }],
  }));

const plainTopics = (courseId, n) =>
  Array.from({ length: n }, (_, i) => ({
    id: `${courseId}-T${i + 1}`,
    courseId,
    title: `Сэдэв ${i + 1}`,
    order: i + 1,
    lectures: [],
  }));

const TOPICS = { C01: webTopics, C02: plainTopics("C02", 3), C03: plainTopics("C03", 2) };

const reply = (status, body) => ({ ok: status < 400, status, statusText: "", json: async () => body });

function serveApi() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => {
      const u = new URL(url, "http://localhost");
      if (u.pathname === "/api/courses/explore") {
        const search = (u.searchParams.get("search") || "").toLowerCase();
        const category = u.searchParams.get("category") || "";
        return reply(
          200,
          COURSES.filter((c) => c.title.toLowerCase().includes(search) && (!category || c.category === category)),
        );
      }
      const topics = u.pathname.match(/^\/api\/courses\/([^/]+)\/topics$/);
      if (topics) return reply(200, TOPICS[topics[1]] ?? []);
      return reply(404, { message: "Not found" });
    }),
  );
}

function memoryStorage(seed = {}) {
  const store = { ...seed };
  return {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
    clear: () => Object.keys(store).forEach((k) => delete store[k]),
  };
}

// Оюутан эхний 3 сэдвийг дуусгасан → 4-р сэдэв (L04) "одоогийн"
const seedProgress = () =>
  JSON.stringify(["TP01", "TP02", "TP03"].map((topicId) => ({ userId: "S01", topicId, status: "DONE", knowledgeScore: 100 })));

const renderPage = () =>
  render(
    <MemoryRouter>
      <ExploreCourses user={student} />
    </MemoryRouter>,
  );

const courseList = () => within(screen.getByRole("list", { name: "Хичээлүүд" }));
const see = (text) => waitFor(() => expect(courseList().getByText(text)).toBeInTheDocument());

beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage({ [PROGRESS_KEY]: seedProgress() }));
  serveApi();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ExploreCourses", () => {
  it("shows every course with the student's progress", async () => {
    renderPage();

    await see("Веб систем ба технологи");
    await see("Үйлдлийн систем");
    await see("Өгөгдлийн сан");
    expect(courseList().getByText("3 / 6 сэдэв дууссан · 6 лекц")).toBeInTheDocument();
    expect(screen.getByTestId("explore-list")).toBeInTheDocument();
  });

  it("lists the selected course's topics with done / current / next states and lecture links", async () => {
    renderPage();

    const detail = within(await screen.findByRole("region", { name: /Веб систем ба технологи — сэдвүүд/ }));
    expect(detail.getAllByText("Дууссан")).toHaveLength(3);
    expect(detail.getByText("Үргэлжилж байна")).toBeInTheDocument();
    expect(detail.getAllByText("Дараагийн")).toHaveLength(2);
    expect(detail.getAllByRole("link", { name: "Лекц үзэх" })[0]).toHaveAttribute("href", "/explore/lecture/L01");
  });

  it("continues the current topic from the course card", async () => {
    renderPage();

    const link = await screen.findByRole("link", { name: "Үргэлжлүүлэх: Веб систем ба технологи" });
    expect(link).toHaveAttribute("href", "/explore/lecture/L04");
  });

  it("switches the detail panel when another course is selected", async () => {
    renderPage();
    await see("Үйлдлийн систем");

    fireEvent.click(courseList().getByRole("button", { name: /Үйлдлийн систем/ }));

    const detail = within(await screen.findByRole("region", { name: /Үйлдлийн систем — сэдвүүд/ }));
    expect(detail.getByText("Сэдэв 1")).toBeInTheDocument();
    expect(detail.getAllByText("Лекц удахгүй")).toHaveLength(3);
  });

  it("filters by search text (case-insensitive) after a short debounce", async () => {
    renderPage();
    await see("Веб систем ба технологи");

    fireEvent.change(screen.getByLabelText("Хичээл хайх"), { target: { value: "ӨГӨГДЛИЙН" } });

    await see("Өгөгдлийн сан");
    await waitFor(() => expect(courseList().queryByText("Веб систем ба технологи")).toBeNull());
  });

  it("filters by category chip", async () => {
    renderPage();
    await see("Веб систем ба технологи");

    const chips = within(await screen.findByRole("group", { name: "Ангилал" }));
    fireEvent.click(await chips.findByRole("button", { name: /Үйлдлийн систем/ }));

    await see("Үйлдлийн систем");
    await waitFor(() => expect(courseList().queryByText("Веб систем ба технологи")).toBeNull());
  });

  it("shows an empty state and clears the filters", async () => {
    renderPage();
    await see("Веб систем ба технологи");

    fireEvent.change(screen.getByLabelText("Хичээл хайх"), { target: { value: "zzzz" } });
    expect(await screen.findByTestId("state-empty", {}, { timeout: 2000 })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Шүүлтүүр арилгах" }));
    await see("Веб систем ба технологи");
  });

  it("shows an error message when the data cannot be loaded", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));
    renderPage();

    expect(await screen.findByTestId("state-error")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });
});
