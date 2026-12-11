
/* =====================================
   MY STUDENT - SUPABASE RESOURCE UPLOAD
   File: uploading.js
===================================== */

document.addEventListener("DOMContentLoaded", () => {
    const $ = (id) => document.getElementById(id);

    const loginForm = $("loginForm");
    const loginCard = $("loginCard");
    const uploadCard = $("uploadCard");
    const uploadForm = $("uploadForm");
    const libraryCard = $("libraryCard");

    const loginStatus = $("loginStatus");
    const statusMessage = $("statusMessage");
    const uploadButton = uploadForm.querySelector(
        'button[type="submit"]'
    );

   const BUCKET = "student-resources";
const TABLE = "student_resources";
const MAX_FILE_SIZE = 50 * 1024 * 1024;

    let resources = [];

    /* =====================================
       CHECK SUPABASE CONFIGURATION
    ===================================== */

    if (
        typeof supabaseClient === "undefined" ||
        !window.supabase
    ) {
        showMessage(
            loginStatus,
            "Supabase did not load. Check supabase-config.js.",
            "error"
        );
        return;
    }

    /* =====================================
       STATUS MESSAGES
    ===================================== */

    function showMessage(element, message, type = "") {
        element.textContent = message;
        element.className = "status";

        if (type) {
            element.classList.add(type);
        }
    }

    function setButtonLoading(button, loading, text) {
        button.disabled = loading;

        if (loading) {
            button.dataset.originalText = button.textContent;
            button.textContent = text;
        } else if (button.dataset.originalText) {
            button.textContent = button.dataset.originalText;
            delete button.dataset.originalText;
        }
    }

    /* =====================================
       ADMIN AUTHORIZATION
    ===================================== */

    async function isAdmin(userId) {
        const { data, error } = await supabaseClient
            .from("admin_users")
            .select("user_id")
            .eq("user_id", userId)
            .maybeSingle();

        if (error) {
            throw error;
        }

        return Boolean(data);
    }

    async function showAdminPanel(user) {
        const authorized = await isAdmin(user.id);

        if (!authorized) {
            await supabaseClient.auth.signOut();

            loginCard.classList.remove("hidden");
            uploadCard.classList.add("hidden");
            libraryCard.classList.add("hidden");

            showMessage(
                loginStatus,
                "This account is not authorized as an admin.",
                "error"
            );

            return;
        }

        loginCard.classList.add("hidden");
        uploadCard.classList.remove("hidden");
        libraryCard.classList.remove("hidden");

        showMessage(
            statusMessage,
            "Admin login successful.",
            "success"
        );

        updateCategoryFields();
        await loadResources();
    }

    /* =====================================
       ADMIN LOGIN
    ===================================== */

    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const email = $("adminEmail").value.trim();
        const password = $("adminPassword").value;

        const loginButton = loginForm.querySelector(
            'button[type="submit"]'
        );

        setButtonLoading(loginButton, true, "Signing in...");

        showMessage(loginStatus, "Checking admin account...");

        try {
            const { data, error } =
                await supabaseClient.auth.signInWithPassword({
                    email,
                    password
                });

            if (error) {
                throw error;
            }

            await showAdminPanel(data.user);
        } catch (error) {
            console.error("Login error:", error);

            showMessage(
                loginStatus,
                error.message || "Login failed.",
                "error"
            );
        } finally {
            setButtonLoading(loginButton, false);
        }
    });

    /* =====================================
       CATEGORY FIELD VISIBILITY
    ===================================== */

    function updateCategoryFields() {
        const category = $("resourceType").value;
        const isOther = category === "OTHERS";

        $("semesterField").classList.toggle(
            "hidden",
            isOther
        );

        $("yearField").classList.toggle(
            "hidden",
            isOther
        );

        $("eventDateField").classList.toggle(
            "hidden",
            !isOther
        );

        $("descriptionField").classList.toggle(
            "hidden",
            !isOther
        );

        $("semester").required = !isOther;

        $("eventDate").required = false;

        $("pdfFile").required = !isOther;

        $("fileOptional").textContent = isOther
            ? "(optional for calendar announcements)"
            : "(required)";
    }

    $("resourceType").addEventListener(
        "change",
        updateCategoryFields
    );

    /* =====================================
       PDF FILE PREVIEW
    ===================================== */

    $("pdfFile").addEventListener("change", () => {
        const file = $("pdfFile").files[0];
        const preview = $("filePreview");

        if (!file) {
            preview.textContent = "";
            preview.classList.add("hidden");
            return;
        }

        preview.classList.remove("hidden");

        preview.textContent =
            "Selected: " + file.name +
            " (" + (file.size / (1024 * 1024)).toFixed(2) +
            " MB)";
    });

    /* =====================================
       UPLOAD RESOURCE
    ===================================== */

    uploadForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        setButtonLoading(
            uploadButton,
            true,
            "Saving resource..."
        );

        let filePath = null;
        let uploadedFile = false;

        try {
            const {
                data: sessionData,
                error: sessionError
            } = await supabaseClient.auth.getSession();

            if (sessionError) {
                throw sessionError;
            }

            const user = sessionData.session?.user;

            if (!user) {
                throw new Error(
                    "Your session has expired. Please sign in again."
                );
            }

            if (!(await isAdmin(user.id))) {
                await supabaseClient.auth.signOut();

                throw new Error(
                    "You are not authorized to upload resources."
                );
            }

            const category = $("resourceType").value;
            const title = $("resourceTitle").value.trim();
            const semesterValue = $("semester").value;
            const yearValue = $("resourceYear").value;
            const eventDateValue = $("eventDate").value;
            const description =
                $("eventDescription").value.trim();

            const file = $("pdfFile").files[0];
            const isOther = category === "OTHERS";

            if (!title) {
                throw new Error("Please enter a resource name.");
            }

            if (!isOther && !semesterValue) {
                throw new Error("Please select a semester.");
            }

            if (file) {
                const isPdf =
                    file.type === "application/pdf" ||
                    file.name.toLowerCase().endsWith(".pdf");

                if (!isPdf) {
                    throw new Error(
                        "Please select a valid PDF file."
                    );
                }

                if (file.size > MAX_FILE_SIZE) {
                    throw new Error(
                        "The PDF must be 10 MB or smaller."
                    );
                }

                if (file.size === 0) {
                    throw new Error("The selected file is empty.");
                }
            }

            if (!isOther && !file) {
                throw new Error("Please select a PDF file.");
            }

            if (isOther && !file && !description) {
                throw new Error(
                    "Enter announcement details or attach a PDF."
                );
            }

            const semester = isOther
                ? null
                : semesterValue;

            const resourceYear = isOther
                ? null
                : (yearValue ? Number(yearValue) : null);

            const eventDate = isOther
                ? (eventDateValue || null)
                : null;

            let publicUrl = null;

            /* Upload PDF to Supabase Storage if selected */
/* Upload PDF to Supabase Storage if selected */

if (file) {
    const safeName = file.name.replace(
        /[^a-zA-Z0-9._-]/g,
        "_"
    );

    filePath = `${user.id}/${Date.now()}-${safeName}`;

    showMessage(
        statusMessage,
        "Uploading PDF to online storage..."
    );

    const { data, error } = await supabaseClient.storage
        .from(BUCKET)
        .upload(filePath, file, {
            contentType: "application/pdf",
            cacheControl: "3600",
            upsert: false
        });

    if (error) {
        console.error("Upload error:", error);
        throw error;
    }

    uploadedFile = true;

    const { data: publicData } = supabaseClient.storage
        .from(BUCKET)
        .getPublicUrl(filePath);

    publicUrl = publicData.publicUrl;
}
            /* Save resource details to Supabase */

            showMessage(
                statusMessage,
                "Saving resource details..."
            );

           const resourceData = {
    title,
    category,
    semester,
    year: resourceYear,
    event_date: eventDate,
    description: description || null,
    file_url: publicUrl,
    file_path: filePath,
    file_name: file ? file.name : null,
    uploaded_by: user.id
};
            const { error: databaseError } =
                await supabaseClient
                    .from(TABLE)
                    .insert(resourceData);

            if (databaseError) {
                throw databaseError;
            }

            showMessage(
                statusMessage,
                "Resource saved successfully!",
                "success"
            );

            uploadForm.reset();

            $("filePreview").textContent = "";
            $("filePreview").classList.add("hidden");

            updateCategoryFields();

            await loadResources();

        } catch (error) {
            console.error("Resource upload error:", error);

            /* Remove the uploaded PDF if database save failed */

            if (uploadedFile && filePath) {
                const { error: cleanupError } =
                    await supabaseClient.storage
                        .from(BUCKET)
                        .remove([filePath]);

                if (cleanupError) {
                    console.error(
                        "Could not remove unused PDF:",
                        cleanupError
                    );
                }
            }

            showMessage(
                statusMessage,
                error.message || "Could not save the resource.",
                "error"
            );

        } finally {
            setButtonLoading(uploadButton, false);
        }
    });

    /* =====================================
       LOAD RECENT RESOURCES
    ===================================== */

    async function loadResources() {
        const list = $("resourceList");

        list.replaceChildren();

        const loading = document.createElement("p");
        loading.className = "empty";
        loading.textContent = "Loading resources...";

        list.appendChild(loading);

        try {
            const { data, error } = await supabaseClient
                .from(TABLE)
                .select("*")
                .order("created_at", { ascending: false });

            if (error) {
                throw error;
            }

            resources = data || [];

            renderResources();

        } catch (error) {
            console.error("Library error:", error);

            list.replaceChildren();

            const message = document.createElement("p");
            message.className = "empty";
            message.textContent =
                "Could not load resources: " + error.message;

            list.appendChild(message);
        }
    }

    /* =====================================
       DISPLAY RESOURCE LIBRARY
    ===================================== */

    function renderResources() {
        const list = $("resourceList");

        list.replaceChildren();

        if (resources.length === 0) {
            const empty = document.createElement("p");
            empty.className = "empty";
            empty.textContent = "No resources uploaded yet.";

            list.appendChild(empty);
            return;
        }

        resources.forEach((resource) => {
            const item = document.createElement("article");
            item.className = "resource-item";

            const info = document.createElement("div");
            info.className = "resource-info";

            const heading = document.createElement("h3");
            heading.textContent = resource.title;

            const details = document.createElement("p");

            const category = resource.category || "UNKNOWN";
            const semester = resource.semester
                ? " · " + resource.semester.toUpperCase()
                : "";

            const date = resource.created_at
                ? " · " +
                    new Date(resource.created_at)
                        .toLocaleDateString()
                : "";

            details.textContent =
                category + semester + date;

            info.append(heading, details);

            const actions = document.createElement("div");
            actions.className = "resource-actions";

            if (resource.file_url) {
                const openButton =
                    document.createElement("button");

                openButton.type = "button";
                openButton.className = "open-btn";
                openButton.textContent = "Open PDF";

                openButton.addEventListener("click", () => {
                    window.open(
                        resource.file_url,
                        "_blank",
                        "noopener,noreferrer"
                    );
                });

                actions.appendChild(openButton);
            }

            const deleteButton =
                document.createElement("button");

            deleteButton.type = "button";
            deleteButton.className = "delete-btn";
            deleteButton.textContent = "Delete";

            deleteButton.addEventListener("click", () => {
                deleteResource(resource, deleteButton);
            });

            actions.appendChild(deleteButton);

            item.append(info, actions);
            list.appendChild(item);
        });
    }

    /* =====================================
       DELETE RESOURCE
    ===================================== */

    async function deleteResource(resource, button) {
        const confirmed = window.confirm(
            'Delete "' + resource.title +
            '"? This action cannot be undone.'
        );

        if (!confirmed) {
            return;
        }

        setButtonLoading(button, true, "Deleting...");

        try {
            const {
                data: sessionData,
                error: sessionError
            } = await supabaseClient.auth.getSession();

            if (sessionError) {
                throw sessionError;
            }

            const user = sessionData.session?.user;

            if (!user || !(await isAdmin(user.id))) {
                throw new Error(
                    "You must be an authorized admin to delete resources."
                );
            }

            /* Delete the database record first */

            const { error: rowError } =
                await supabaseClient
                    .from(TABLE)
                    .delete()
                    .eq("id", resource.id);

            if (rowError) {
                throw rowError;
            }

            /* Then remove its stored PDF, if one exists */

            if (resource.file_path) {
                const { error: storageError } =
                    await supabaseClient.storage
                        .from(BUCKET)
                        .remove([resource.file_path]);

                if (storageError) {
                    console.error(
                        "Resource row deleted, but PDF removal failed:",
                        storageError
                    );
                }
            }

            showMessage(
                statusMessage,
                "Resource deleted.",
                "success"
            );

            await loadResources();

        } catch (error) {
            console.error("Delete error:", error);

            showMessage(
                statusMessage,
                error.message || "Could not delete the resource.",
                "error"
            );

        } finally {
            setButtonLoading(button, false);
        }
    }

    /* =====================================
       REFRESH LIBRARY
    ===================================== */

    $("refreshBtn").addEventListener("click", loadResources);

    /* =====================================
       ADMIN LOGOUT
    ===================================== */

    $("logoutBtn").addEventListener("click", async () => {
        const { error } = await supabaseClient.auth.signOut();

        if (error) {
            showMessage(
                statusMessage,
                error.message || "Could not sign out.",
                "error"
            );

            return;
        }

        loginForm.reset();
        uploadForm.reset();

        loginCard.classList.remove("hidden");
        uploadCard.classList.add("hidden");
        libraryCard.classList.add("hidden");

        $("filePreview").textContent = "";
        $("filePreview").classList.add("hidden");

        showMessage(
            loginStatus,
            "You have signed out.",
            "success"
        );
    });

    /* =====================================
       RESTORE EXISTING SESSION
    ===================================== */

    async function restoreSession() {
        try {
            const {
                data: sessionData,
                error
            } = await supabaseClient.auth.getSession();

            if (error) {
                throw error;
            }

            const user = sessionData.session?.user;

            if (user) {
                await showAdminPanel(user);
            }
        } catch (error) {
            console.error("Session error:", error);

            showMessage(
                loginStatus,
                "Could not restore your session. Please sign in again.",
                "error"
            );
        }
    }

    updateCategoryFields();
    restoreSession();
});
