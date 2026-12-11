
(() => {
  "use strict";

  const url = window.MY_STUDENT_SUPABASE_URL;
  const key = window.MY_STUDENT_SUPABASE_KEY;

  if (!window.supabase || !url || !key ||
      url.includes("YOUR_SUPABASE") ||
      key.includes("YOUR_SUPABASE")) {
    return;
  }

  const db = supabaseClient;
  const page = location.pathname.split("/").pop().toLowerCase();

  const pageTypes = {
    "book.html": "BOOKS",
    "notes.html": "NOTES",
    "paper.html": "PAPERS",
    "calendar.html": "OTHERS"
  };

  const type = pageTypes[page];
  if (!type) return;

  const listIds = {
    BOOKS: "bookList",
    NOTES: "noteList",
    PAPERS: "paperList"
  };

  function addText(tag, text) {
    const element = document.createElement(tag);
    element.textContent = text || "";
    return element;
  }

  function addPDF(container, item) {
    const classNames = {
      BOOKS: "book",
      NOTES: "note",
      PAPERS: "paper"
    };

    const card = document.createElement(
      "div"
    );

    card.className = type === "OTHERS"
      ? "pdf-card cloud-uploaded-resource"
      : `${classNames[type]} cloud-uploaded-resource`;

    if (type === "OTHERS") {
      card.append(
        addText("h3", item.title),
        addText("p", item.description || item.event_date || "")
      );

      if (item.file_url) {
        const buttons = document.createElement("div");
        buttons.className = "btns";

        const link = addText("a", "View PDF");
        link.href = item.file_url;
        link.target = "_blank";
        link.rel = "noopener";

        buttons.append(link);
        card.append(buttons);
      }
    } else {
      card.append(addText("span", item.title));

      const link = document.createElement("a");
      link.href = item.file_url;
      link.target = "_blank";
      link.rel = "noopener";

      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "Open PDF";

      link.append(button);
      card.append(link);
    }

    container.append(card);
  }

  let cloudResources = [];

  async function refreshResources() {
    const { data, error } = await db
      .from("student_resources")
      .select("*")
      .eq("category", type)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Unable to load uploaded resources:", error.message);
      return;
    }

    cloudResources = data || [];
    renderResources();
  }

  function renderResources() {
    if (type === "OTHERS") {
      const container = document.querySelector(".calendar");
      if (!container) return;

      container
        .querySelectorAll(".cloud-uploaded-resource")
        .forEach(element => element.remove());

      cloudResources.forEach(item => addPDF(container, item));
      return;
    }

    const select = document.getElementById("sem");
    const container = document.getElementById(listIds[type]);

    if (!select || !container) return;

    container
      .querySelectorAll(".cloud-uploaded-resource")
      .forEach(element => element.remove());

    const semester = select.value;
    if (!semester) return;

    cloudResources
      .filter(item => item.semester === semester && item.file_url)
      .forEach(item => addPDF(container, item));
  }

  if (type !== "OTHERS") {
    const select = document.getElementById("sem");

    if (select) {
      // The existing inline onchange runs too; this only adds cloud PDFs.
      select.addEventListener("change", renderResources);
    }
  }

refreshResources();

window.addEventListener("focus", refreshResources);

  // Requires student_resources to be enabled for Supabase Realtime.
  db.channel("student-resources-live-" + type)
    .on(
        "postgres_changes",
        {
            event: "*",
            schema: "public",
            table: "student_resources"
        },
        refreshResources
    )
    .subscribe();
})();
