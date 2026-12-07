import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import TeacherCourseForm from "../task-04-teacher/TeacherCourseForm";

/* ── Mock useNavigate ── */
const mockNavigate = vi.fn();
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return { ...actual, useNavigate: () => mockNavigate };
});

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/teacher/courses/new"]}>
      <TeacherCourseForm />
    </MemoryRouter>
  );
}

// Lab 6: POST /api/teacher/courses, POST /api/teacher/lectures-ийг дуурайна
function serveApi({ courseStatus = 201, courseBody, uploadStatus = 201, uploadBody } = {}) {
  const fetch = vi.fn(async (url, options = {}) => {
    // Lab 6: POST /api/uploads/material — body нь File (JSON биш)
    if (url === "/api/uploads/material") {
      const name = decodeURIComponent(options.headers["X-File-Name"]);
      return uploadStatus === 201
        ? {
            ok: true,
            status: 201,
            json: async () => ({
              material: { id: "a".repeat(24), name, type: "pdf", sizeBytes: options.body.size, url: `/api/uploads/material/${"a".repeat(24)}` },
            }),
          }
        : { ok: false, status: uploadStatus, json: async () => uploadBody };
    }
    const body = options.body ? JSON.parse(options.body) : {};
    if (url === "/api/teacher/courses") {
      return courseStatus === 201
        ? { ok: true, status: 201, json: async () => ({ course: { id: "C04", ...body } }) }
        : { ok: false, status: courseStatus, json: async () => courseBody };
    }
    if (url === "/api/teacher/lectures") {
      return { ok: true, status: 201, json: async () => ({ lecture: { id: "L07", title: body.title } }) };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  mockNavigate.mockReset();
  vi.unstubAllGlobals();
});

describe("TeacherCourseForm", () => {
  it("renders page-teacher-course-form", () => {
    renderPage();
    expect(screen.getByTestId("page-teacher-course-form")).toBeTruthy();
  });

  it("shows validation errors when saving with empty fields", async () => {
    renderPage();

    fireEvent.click(screen.getByTestId("course-save"));

    expect(await screen.findByTestId("course-title-error")).toBeTruthy();
    expect(screen.getByTestId("course-title-error").textContent).toBe(
      "Хичээлийн нэр оруулна уу"
    );
    expect(screen.getByTestId("course-category-error").textContent).toBe(
      "Ангилал сонгоно уу"
    );
    expect(screen.getByTestId("course-description-error").textContent).toBe(
      "Тайлбар оруулна уу"
    );
  });

  it("shows validation error for short title", async () => {
    renderPage();

    fireEvent.change(screen.getByTestId("course-title-input"), {
      target: { value: "AB" },
    });
    fireEvent.click(screen.getByTestId("course-save"));

    expect(await screen.findByTestId("course-title-error")).toBeTruthy();
    expect(screen.getByTestId("course-title-error").textContent).toBe(
      "Нэр хамгийн багадаа 3 тэмдэгт"
    );
  });

  it("shows validation error for short description", async () => {
    renderPage();

    fireEvent.change(screen.getByTestId("course-title-input"), {
      target: { value: "Веб систем" },
    });
    fireEvent.click(screen.getByTestId("course-category-WEB"));
    fireEvent.change(screen.getByTestId("course-description-input"), {
      target: { value: "Богино" },
    });
    fireEvent.click(screen.getByTestId("course-save"));

    expect(await screen.findByTestId("course-description-error")).toBeTruthy();
    expect(screen.getByTestId("course-description-error").textContent).toBe(
      "Тайлбар хамгийн багадаа 10 тэмдэгт"
    );
  });

  it("saves valid form via POST /api/teacher/courses and navigates to /teacher", async () => {
    const fetch = serveApi();
    renderPage();

    fireEvent.change(screen.getByTestId("course-title-input"), {
      target: { value: "Веб систем ба технологи" },
    });
    fireEvent.click(screen.getByTestId("course-category-WEB"));
    fireEvent.change(screen.getByTestId("course-description-input"), {
      target: { value: "Вебийн архитектур, HTTP, HTML/CSS, JavaScript судлах." },
    });

    fireEvent.click(screen.getByTestId("course-save"));

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith("/teacher");
    });
    const [, options] = fetch.mock.calls.find(([url]) => url === "/api/teacher/courses");
    expect(JSON.parse(options.body)).toMatchObject({ title: "Веб систем ба технологи", category: "WEB" });
    expect(fetch.mock.calls.some(([url]) => url === "/api/teacher/lectures")).toBe(false);
  });

  it("shows the server's 422 error under the title and stays on the page", async () => {
    serveApi({ courseStatus: 422, courseBody: { message: "Ийм нэртэй хичээл аль хэдийн байна", field: "title" } });
    renderPage();
    fireEvent.change(screen.getByTestId("course-title-input"), { target: { value: "Веб систем ба технологи" } });
    fireEvent.click(screen.getByTestId("course-category-WEB"));
    fireEvent.change(screen.getByTestId("course-description-input"), {
      target: { value: "Вебийн архитектур, HTTP, HTML/CSS судлах." },
    });
    fireEvent.click(screen.getByTestId("course-save"));

    expect(await screen.findByTestId("course-form-error")).toBeTruthy();
    expect(screen.getByTestId("course-title-error").textContent).toContain("аль хэдийн");
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("shows material file type validation error", () => {
    renderPage();

    const fileInput = screen.getByTestId("material-input");
    const invalidFile = new File(["content"], "test.zip", {
      type: "application/zip",
    });

    fireEvent.change(fileInput, { target: { files: [invalidFile] } });

    expect(screen.getByTestId("material-error")).toBeTruthy();
    expect(screen.getByTestId("material-error").textContent).toBe(
      "Зөвхөн pdf, pptx, docx, png, jpg файл"
    );
  });

  it("shows material file size validation error", () => {
    renderPage();

    const fileInput = screen.getByTestId("material-input");
    // Create a file object with a large size
    const largeFile = new File(["x"], "big.pdf", { type: "application/pdf" });
    Object.defineProperty(largeFile, "size", { value: 11 * 1024 * 1024 });

    fireEvent.change(fileInput, { target: { files: [largeFile] } });

    expect(screen.getByTestId("material-error")).toBeTruthy();
    expect(screen.getByTestId("material-error").textContent).toBe(
      "Файл 10 MB-аас их байна"
    );
  });

  it("accepts valid material file", () => {
    renderPage();

    const fileInput = screen.getByTestId("material-input");
    const validFile = new File(["content"], "slides.pdf", {
      type: "application/pdf",
    });

    fireEvent.change(fileInput, { target: { files: [validFile] } });

    expect(screen.queryByTestId("material-error")).toBeNull();
    expect(screen.getByText(/slides\.pdf/)).toBeTruthy();
  });

  // Lab 6: материал серверт upload хийгдэж, хариуны холбоос хичээлд хадгалагдана
  function fillValidCourse() {
    fireEvent.change(screen.getByTestId("course-title-input"), { target: { value: "Мобайл хөгжүүлэлт" } });
    fireEvent.click(screen.getByTestId("course-category-PROGRAMMING"));
    fireEvent.change(screen.getByTestId("course-description-input"), {
      target: { value: "React Native ашиглан гар утасны апп бүтээх." },
    });
    const file = new File(["%PDF-1.4"], "Лекц 1.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByTestId("material-input"), { target: { files: [file] } });
    return file;
  }

  it("uploads materials via POST /api/uploads/material before creating the course", async () => {
    const fetch = serveApi();
    renderPage();
    const file = fillValidCourse();
    fireEvent.click(screen.getByTestId("course-save"));

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith("/teacher"));
    const [, upload] = fetch.mock.calls.find(([url]) => url === "/api/uploads/material");
    expect(upload.method).toBe("POST");
    expect(upload.body).toBe(file);
    expect(upload.headers["Content-Type"]).toBe("application/pdf");
    expect(decodeURIComponent(upload.headers["X-File-Name"])).toBe("Лекц 1.pdf");

    const [, create] = fetch.mock.calls.find(([url]) => url === "/api/teacher/courses");
    expect(JSON.parse(create.body).materials).toEqual([
      expect.objectContaining({ name: "Лекц 1.pdf", url: `/api/uploads/material/${"a".repeat(24)}` }),
    ]);
  });

  it("shows the server's upload error (413) and creates no course", async () => {
    const fetch = serveApi({ uploadStatus: 413, uploadBody: { message: "Файл 10 MB-аас хэтрэхгүй", field: "file" } });
    renderPage();
    fillValidCourse();
    fireEvent.click(screen.getByTestId("course-save"));

    expect(await screen.findByTestId("material-error")).toBeTruthy();
    expect(screen.getByTestId("material-error").textContent).toBe("Файл 10 MB-аас хэтрэхгүй");
    expect(fetch.mock.calls.some(([url]) => url === "/api/teacher/courses")).toBe(false);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("cancel button navigates back to /teacher", () => {
    renderPage();

    fireEvent.click(screen.getByTestId("course-cancel"));

    expect(mockNavigate).toHaveBeenCalledWith("/teacher");
  });
});
