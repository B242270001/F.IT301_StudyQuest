import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import TeacherRoom from "../task-04-teacher/TeacherRoom";
import coursesData from "../../public/mock/courses.json";
import usersData from "../../public/mock/users.json";

/* ── Lab 6: backend API-г дуурайх (GET /api/teacher/overview, DELETE /api/teacher/courses/:id) ── */
const students = usersData.users.filter((u) => u.role === "STUDENT");
const overview = (courses = coursesData.courses) => ({
  stats: { courseCount: courses.length, studentCount: students.length, avgScore: 72, attemptCount: 9 },
  xpByCourse: courses.map((c) => ({ courseId: c.id, title: c.title, xp: 400 })),
  courses,
  students,
});

function serveMock(override) {
  const fetch = vi.fn(async (url, options = {}) => {
    const custom = override?.(url, options);
    if (custom) return custom;
    if (url === "/api/teacher/overview") return { ok: true, status: 200, json: async () => overview() };
    if (url.startsWith("/api/teacher/courses/") && options.method === "DELETE") {
      return { ok: true, status: 204, json: async () => null };
    }
    return { ok: false, status: 404, json: async () => ({ message: "Not found" }) };
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const teacher = { id: "U10", displayName: "Д. Батбаяр", role: "TEACHER" };
const onLogout = vi.fn();

function renderPage(user = teacher) {
  return render(
    <MemoryRouter initialEntries={["/teacher"]}>
      <TeacherRoom user={user} onLogout={onLogout} />
    </MemoryRouter>
  );
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("TeacherRoom", () => {
  it("renders page-teacher-room", async () => {
    serveMock();
    renderPage();

    expect(screen.getByTestId("page-teacher-room")).toBeTruthy();
  });

  it("shows statistics after loading", async () => {
    serveMock();
    renderPage();

    expect(await screen.findByTestId("stat-courses")).toBeTruthy();
    expect(screen.getByTestId("stat-students")).toBeTruthy();
    expect(screen.getByTestId("stat-avg-score")).toBeTruthy();
    expect(screen.getByTestId("stat-attempts")).toBeTruthy();

    // Verify course count matches mock data
    expect(screen.getByTestId("stat-courses").textContent).toContain(
      String(coursesData.courses.length)
    );
  });

  it("shows course table with data from mock", async () => {
    serveMock();
    renderPage();

    // Wait for courses to load
    const rows = await screen.findAllByTestId("course-row");
    expect(rows).toHaveLength(coursesData.courses.length);

    // First course title is visible (bar chart болон table-д давхардах тул getAllByText)
    expect(screen.getAllByText("Веб систем ба технологи").length).toBeGreaterThan(0);
  });

  it("shows student table with student data", async () => {
    serveMock();
    renderPage();

    // Wait for data to load and find student search
    const searchInput = await screen.findByTestId("student-search");
    expect(searchInput).toBeTruthy();

    // Students from the API should appear (only STUDENT role)
    expect(screen.getByText(students[0].displayName)).toBeTruthy();
  });

  it("filters students by search input", async () => {
    serveMock();
    renderPage();

    const searchInput = await screen.findByTestId("student-search");

    // Search for a specific student
    fireEvent.change(searchInput, { target: { value: "Анужин" } });

    // Only the matching student should be visible
    expect(screen.getByText("Д. Анужин")).toBeTruthy();
    expect(screen.queryByText("А. Саруул")).toBeNull();
  });

  it("shows empty state when no courses exist", async () => {
    serveMock((url) =>
      url === "/api/teacher/overview" ? { ok: true, status: 200, json: async () => overview([]) } : undefined
    );
    renderPage();

    expect(await screen.findByTestId("state-empty")).toBeTruthy();
    expect(screen.getAllByText(/Хичээл алга/).length).toBeGreaterThan(0);
  });

  it("delete button opens a confirmation dialog; cancel keeps the course", async () => {
    const fetch = serveMock();
    renderPage();

    const deleteButtons = await screen.findAllByTestId(/^course-delete-btn-/);
    fireEvent.click(deleteButtons[0]);

    expect(screen.getByTestId("confirm-dialog")).toBeTruthy();
    fireEvent.click(screen.getByTestId("confirm-cancel"));
    expect(screen.queryByTestId("confirm-dialog")).toBeNull();
    expect(screen.getAllByTestId("course-row")).toHaveLength(coursesData.courses.length);
    expect(fetch.mock.calls.some(([, o]) => o?.method === "DELETE")).toBe(false);
  });

  it("removes course from table when delete is confirmed", async () => {
    serveMock();
    renderPage();

    const rowsBefore = await screen.findAllByTestId("course-row");
    const initialCount = rowsBefore.length;

    fireEvent.click(screen.getAllByTestId(/^course-delete-btn-/)[0]);
    fireEvent.click(screen.getByTestId("confirm-delete"));

    // After deletion, one fewer row
    await waitFor(() => {
      const rowsAfter = screen.getAllByTestId("course-row");
      expect(rowsAfter).toHaveLength(initialCount - 1);
    });
  });

  it("calls DELETE /api/teacher/courses/:id when deletion is confirmed", async () => {
    const fetch = serveMock();
    renderPage();

    fireEvent.click((await screen.findAllByTestId(/^course-delete-btn-/))[0]);
    fireEvent.click(screen.getByTestId("confirm-delete"));
    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        `/api/teacher/courses/${coursesData.courses[0].id}`,
        expect.objectContaining({ method: "DELETE" })
      )
    );
  });

  it("shows server stats from /api/teacher/overview", async () => {
    serveMock();
    renderPage();
    expect((await screen.findByTestId("stat-avg-score")).textContent).toContain("72");
    expect(screen.getByTestId("stat-attempts").textContent).toContain("9");
  });

  it("shows the error state when the API fails", async () => {
    serveMock((url) =>
      url === "/api/teacher/overview"
        ? { ok: false, status: 500, json: async () => ({ message: "Серверийн алдаа" }) }
        : undefined
    );
    renderPage();
    expect(await screen.findByTestId("state-error")).toBeTruthy();
  });

  it("shows loading state initially", () => {
    serveMock();
    renderPage();

    expect(screen.getByTestId("state-loading")).toBeTruthy();
  });
});
