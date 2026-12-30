const navLinks = document.querySelectorAll(".nav-link");
const pageTitle = document.getElementById("page-title");
const dashboardContent = document.getElementById("dashboard-content");

let guests = [];
let editingGuestId = null;
let nextGuestId = 1;

let tags = [];
let editingTagId = null;

const pageMessages = {
    overview: {
        title: "Overview",
        heading: "Welcome to your dashboard",
        description: "Manage your wedding website and guests from one place."
    },
    guests: {
        title: "Guests",
        heading: "Guest management",
        description: "Add, edit, search and organise your wedding guests."
    },
    tags: {
    title: "Tag groups",
    heading: "Tag groups",
    description: "Organise your guest categories."
},
    events: {
    title: "Tag assignments",
    heading: "Tag assignments",
    description: "Manage which guest categories are invited to each event."
},
    pages: {
        title: "Website Pages",
        heading: "Website page management",
        description: "Manage your website pages and guest access permissions."
    },
    seating: {
        title: "Seating Plan",
        heading: "Seating plan",
        description: "Organise tables and guest seating arrangements."
    },
    settings: {
        title: "Settings",
        heading: "Dashboard settings",
        description: "Manage your administrator account and dashboard settings."
    }
};

function showPage(pageKey) {
    const page = pageMessages[pageKey];
    if (!page) return;

    pageTitle.textContent = page.title;

    if (pageKey === "overview") {
    renderOverviewPage();
} else if (pageKey === "guests") {
    renderGuestsPage();
} else if (pageKey === "tags") {
    renderTagsPage();
} else if (pageKey === "events") {
    renderEventsPage();
} else {
    dashboardContent.innerHTML = `
        <div class="welcome-section">
            <h2>${page.heading}</h2>
            <p>${page.description}</p>
        </div>
        <div class="dashboard-section">
            <h3>${page.title}</h3>
            <p>This section is ready for us to build.</p>
        </div>
    `;
}

    navLinks.forEach(link => {
        link.classList.toggle("active", link.dataset.page === pageKey);
    });
}


async function renderOverviewPage() {
    dashboardContent.innerHTML = `
        <div class="welcome-section">
            <h2>Wedding overview</h2>
            <p>Track your guests and monitor responses across every event.</p>
        </div>

        <div id="overview-statistics">
            <p>Loading RSVP statistics...</p>
        </div>

        <div class="dashboard-section">
            <h3>Event breakdown</h3>
            <p>Select an event to see its guest responses.</p>
            <div id="overview-event-cards"></div>
        </div>

<div class="dashboard-section">
    <h3>Guest breakdown</h3>
    <p>
        View each guest's RSVP status across all wedding events.
    </p>
    <div id="overview-guest-breakdown">
        <p>Loading guest breakdown...</p>
    </div>
</div>

        <div class="dashboard-section" id="overview-event-details">
            <p>Select an event above to view its guest list.</p>
        </div>
    `;

    const statisticsContainer =
        document.getElementById("overview-statistics");

    const eventCardsContainer =
        document.getElementById("overview-event-cards");

    const detailsContainer =
        document.getElementById("overview-event-details");

    const [
        guestResult,
        eventResult,
        tagResult,
        guestTagResult,
        groupTagResult,
        assignmentResult,
        rsvpResult
    ] = await Promise.all([
        window.supabaseClient
            .from("guests")
            .select("id, first_name, last_name, invitation_group_id"),

        window.supabaseClient
            .from("events")
            .select("id, event_name")
            .order("event_name"),

        window.supabaseClient
            .from("tags")
            .select("id, name")
            .order("name"),

        window.supabaseClient
            .from("guest_tags")
            .select("guest_id, tag_id"),

        window.supabaseClient
            .from("group_tags")
            .select("group_id, tag_id"),

        window.supabaseClient
            .from("tag_events")
            .select("event_id, tag_id"),

        window.supabaseClient
            .from("rsvps")
            .select("guest_id, event_id, status")
    ]);

    const error =
        guestResult.error ||
        eventResult.error ||
        tagResult.error ||
        guestTagResult.error ||
        groupTagResult.error ||
        assignmentResult.error ||
        rsvpResult.error;

    if (error) {
        statisticsContainer.innerHTML = `
            <p>Unable to load RSVP data:
                ${escapeHTML(error.message)}
            </p>
        `;
        return;
    }

    const overviewGuests = guestResult.data || [];
    const overviewEvents = eventResult.data || [];
    const overviewTags = tagResult.data || [];
    const guestTags = guestTagResult.data || [];
    const groupTags = groupTagResult.data || [];
    const tagEvents = assignmentResult.data || [];
    const rsvps = rsvpResult.data || [];

    const guestTagMap = new Map();
    guestTags.forEach(row => {
        if (!guestTagMap.has(row.guest_id)) {
            guestTagMap.set(row.guest_id, []);
        }
        guestTagMap.get(row.guest_id).push(row.tag_id);
    });

    const groupTagMap = new Map();
    groupTags.forEach(row => {
        if (!groupTagMap.has(row.group_id)) {
            groupTagMap.set(row.group_id, []);
        }
        groupTagMap.get(row.group_id).push(row.tag_id);
    });

    const invitedEventIds = new Map();

    overviewGuests.forEach(guest => {
        const assignedTags = guest.invitation_group_id
            ? (groupTagMap.get(guest.invitation_group_id) || [])
            : (guestTagMap.get(guest.id) || []);

        const invitedEvents = tagEvents
            .filter(row => assignedTags.includes(row.tag_id))
            .map(row => row.event_id);

        invitedEventIds.set(
            guest.id,
            [...new Set(invitedEvents)]
        );
    });

    const rsvpMap = new Map();

    rsvps.forEach(rsvp => {
        rsvpMap.set(
            `${rsvp.guest_id}:${rsvp.event_id}`,
            rsvp.status
        );
    });

    const invitedGuests = overviewGuests.filter(guest =>
        (invitedEventIds.get(guest.id) || []).length > 0
    );

    const respondedGuests = invitedGuests.filter(guest => {
        const eventIds = invitedEventIds.get(guest.id) || [];

        return eventIds.every(eventId =>
            rsvpMap.has(`${guest.id}:${eventId}`)
        );
    });

    const awaitingGuests = invitedGuests.filter(guest => {
        const eventIds = invitedEventIds.get(guest.id) || [];

        return eventIds.every(eventId =>
            !rsvpMap.has(`${guest.id}:${eventId}`)
        );
    });

    statisticsContainer.innerHTML = `
        <div class="guest-form-fields">
            <div class="guest-form-card">
                <h3>${invitedGuests.length}</h3>
                <p>Guests invited</p>
            </div>

            <div class="guest-form-card">
                <h3>${respondedGuests.length}</h3>
                <p>Responses received</p>
            </div>

            <div class="guest-form-card">
                <h3>${awaitingGuests.length}</h3>
                <p>Awaiting response</p>
            </div>
        </div>
    `;

        const breakdownContainer = document.getElementById(
        "overview-guest-breakdown"
    );

    const breakdownEvents = [
        "Welcome Party",
        "Ceremony",
        "Reception",
        "After Party"
    ].map(name =>
        overviewEvents.find(event =>
            event.event_name.toLowerCase() === name.toLowerCase()
        )
    ).filter(Boolean);

    breakdownContainer.innerHTML = `
        <div style="overflow-x: auto;">
            <table class="guest-breakdown-table">
                <thead>
                    <tr>
                        <th>Guest</th>
                        ${breakdownEvents.map(event => `
                            <th>${escapeHTML(event.event_name)}</th>
                        `).join("")}
                        <th>Action</th>
                    </tr>
                </thead>

                <tbody>
                    ${invitedGuests
                        .slice()
                        .sort((a, b) =>
                            a.last_name.localeCompare(b.last_name) ||
                            a.first_name.localeCompare(b.first_name)
                        )
                        .map(guest => {
                            const invitedIds =
                                invitedEventIds.get(guest.id) || [];

                            const hasResponse = breakdownEvents.some(event =>
                                rsvpMap.has(`${guest.id}:${event.id}`)
                            );

                            return `
                                <tr>
                                    <td>
                                        ${escapeHTML(guest.first_name)}
                                        ${escapeHTML(guest.last_name)}
                                    </td>

                                    ${breakdownEvents.map(event => {
                                        if (!invitedIds.includes(event.id)) {
                                            return "<td></td>";
                                        }

                                        const status = rsvpMap.get(
                                            `${guest.id}:${event.id}`
                                        );

                                        const symbol = {
                                            attending: "✓",
                                            declined: "✕"
                                        }[status] || "—";

                                        return `<td>${symbol}</td>`;
                                    }).join("")}

                                    <td>
                                        ${hasResponse ? `
                                            <button
                                                type="button"
                                                class="text-button delete-button"
                                                data-delete-guest-rsvp="${guest.id}"
                                            >
                                                Delete response
                                            </button>
                                        ` : "—"}
                                    </td>
                                </tr>
                            `;
                        }).join("")}
                </tbody>
            </table>
        </div>
    `;

    breakdownContainer
        .querySelectorAll("[data-delete-guest-rsvp]")
        .forEach(button => {
            button.addEventListener("click", async () => {
                const guestId = button.dataset.deleteGuestRsvp;

                const guest = invitedGuests.find(item =>
                    item.id === guestId
                );

                if (!guest) return;

                const confirmed = confirm(
                    `Delete ALL RSVP responses for ${guest.first_name} ${guest.last_name}?`
                );

                if (!confirmed) return;

                button.disabled = true;
                button.textContent = "Deleting...";

                const { error } = await window.supabaseClient
                    .from("rsvps")
                    .delete()
                    .eq("guest_id", guestId);

                if (error) {
                    alert(`Unable to delete responses: ${error.message}`);
                    button.disabled = false;
                    button.textContent = "Delete response";
                    return;
                }

                alert("All RSVP responses for this guest have been deleted.");

                await renderOverviewPage();
            });
        });
        
    function renderEventDetails(event) {
        const eventGuests = invitedGuests.filter(guest =>
            (invitedEventIds.get(guest.id) || [])
                .includes(event.id)
        );

        const attending = eventGuests.filter(guest =>
            rsvpMap.get(`${guest.id}:${event.id}`) === "attending"
        ).length;

        const declined = eventGuests.filter(guest =>
            rsvpMap.get(`${guest.id}:${event.id}`) === "declined"
        ).length;

        const awaiting = eventGuests.length - attending - declined;

        const tagOptions = overviewTags.filter(tag =>
            eventGuests.some(guest => {
                const assignedTags = guest.invitation_group_id
                    ? (groupTagMap.get(guest.invitation_group_id) || [])
                    : (guestTagMap.get(guest.id) || []);

                return assignedTags.includes(tag.id);
            })
        );

        detailsContainer.innerHTML = `
            <h3>${escapeHTML(event.event_name)}</h3>

            <p>
                ${attending} attending ·
                ${declined} declined ·
                ${awaiting} awaiting
            </p>

            <div class="guest-filters">
                <div>
                    <label for="overview-tag-filter">Filter by tag</label>
                    <select id="overview-tag-filter">
                        <option value="">All tags</option>
                        ${tagOptions.map(tag => `
                            <option value="${tag.id}">
                                ${escapeHTML(tag.name)}
                            </option>
                        `).join("")}
                    </select>
                </div>

                <div>
                    <label for="overview-status-filter">Filter by response</label>
                    <select id="overview-status-filter">
                        <option value="">All responses</option>
                        <option value="attending">Accepted</option>
                        <option value="declined">Declined</option>
                        <option value="awaiting">Awaiting response</option>
                    </select>
                </div>
            </div>

            <div id="overview-guest-list"></div>
        `;

        const tagFilter =
            document.getElementById("overview-tag-filter");

        const statusFilter =
            document.getElementById("overview-status-filter");

        const guestList =
            document.getElementById("overview-guest-list");

        function renderFilteredGuests() {
            const selectedTag = tagFilter.value;
            const selectedStatus = statusFilter.value;

            const filteredGuests = eventGuests.filter(guest => {
                const assignedTags = guest.invitation_group_id
                    ? (groupTagMap.get(guest.invitation_group_id) || [])
                    : (guestTagMap.get(guest.id) || []);

                const status = rsvpMap.get(
                    `${guest.id}:${event.id}`
                ) || "awaiting";

                const matchesTag =
                    !selectedTag ||
                    assignedTags.includes(selectedTag);

                const matchesStatus =
                    !selectedStatus ||
                    status === selectedStatus;

                return matchesTag && matchesStatus;
            });

            if (!filteredGuests.length) {
                guestList.innerHTML = "<p>No matching guests found.</p>";
                return;
            }

            guestList.innerHTML = `
                <div class="guest-table">
                    <div class="guest-table-header">
                        <span>Guest name</span>
                        <span>Tag</span>
                        <span>Response</span>
                    </div>

                    ${filteredGuests.map(guest => {
                        const assignedTags = guest.invitation_group_id
                            ? (groupTagMap.get(guest.invitation_group_id) || [])
                            : (guestTagMap.get(guest.id) || []);

                        const guestTagNames = overviewTags
                            .filter(tag => assignedTags.includes(tag.id))
                            .map(tag => escapeHTML(tag.name))
                            .join(", ");

                        const status = rsvpMap.get(
                            `${guest.id}:${event.id}`
                        ) || "awaiting";

                        const statusLabel = {
                            attending: "Accepted",
                            declined: "Declined",
                            awaiting: "Awaiting response"
                        }[status] || status;

                        return `
                            <div class="guest-table-row">
                                <strong>
                                    ${escapeHTML(guest.first_name)}
                                    ${escapeHTML(guest.last_name)}
                                </strong>

                                <span>${guestTagNames || "—"}</span>

                                <span>
    ${statusLabel}
    ${status !== "awaiting" ? `
        <button
            type="button"
            class="text-button delete-button"
            data-delete-rsvp-guest="${guest.id}"
            data-delete-rsvp-event="${event.id}"
        >
            Delete response
        </button>
    ` : ""}
</span>
                            </div>
                        `;
                    }).join("")}
                </div>
            `;
        }

        tagFilter.addEventListener("change", renderFilteredGuests);
        statusFilter.addEventListener("change", renderFilteredGuests);

        renderFilteredGuests();
    }

    eventCardsContainer.innerHTML = overviewEvents.map(event => {
        const eventGuests = invitedGuests.filter(guest =>
            (invitedEventIds.get(guest.id) || [])
                .includes(event.id)
        );

        const attending = eventGuests.filter(guest =>
            rsvpMap.get(`${guest.id}:${event.id}`) === "attending"
        ).length;

        const declined = eventGuests.filter(guest =>
            rsvpMap.get(`${guest.id}:${event.id}`) === "declined"
        ).length;

        const awaiting = eventGuests.length - attending - declined;

        return `
            <button
                type="button"
                class="event-option"
                data-overview-event="${event.id}"
            >
                <strong>${escapeHTML(event.event_name)}</strong>
                <span>
                    ${attending} attending ·
                    ${declined} declined ·
                    ${awaiting} awaiting
                </span>
            </button>
        `;
    }).join("");

    eventCardsContainer
        .querySelectorAll("[data-overview-event]")
        .forEach(button => {
            button.addEventListener("click", () => {
                const event = overviewEvents.find(item =>
                    item.id === button.dataset.overviewEvent
                );

                if (event) renderEventDetails(event);
            });
        });
}

async function renderGuestsPage() {
    dashboardContent.innerHTML = `
        <div class="welcome-section">
            <h2>Guest management</h2>
            <p>Add, edit, search and organise your wedding guests.</p>
        </div>

        <div class="guest-toolbar">
            <div>
                <h3>All guests <span id="guest-count">(0)</span></h3>
                <p>Manage everyone on your wedding guest list.</p>
            </div>

            <div class="guest-form-actions">
                <button class="secondary-button" id="import-guests-button">
                    Import CSV
                </button>

                <button class="primary-button" id="add-guest-button">
                    + Add guest
                </button>
            </div>
        </div>

        <input
            type="file"
            id="guest-csv-file"
            accept=".csv,text/csv"
            hidden
        >

        <div class="guest-search">
            <input
                type="search"
                id="guest-search"
                placeholder="Search by first name or surname..."
            >
        </div>

        <div class="guest-filters">
            <div>
                <label for="guest-tag-filter">Filter by tag</label>
                <select id="guest-tag-filter">
                    <option value="">All tags</option>
                </select>
            </div>

            <div>
                <label for="guest-group-filter">Invitation type</label>
                <select id="guest-group-filter">
                    <option value="all">All guests</option>
                    <option value="standalone">Standalone guests</option>
                    <option value="grouped">Grouped guests</option>
                </select>
            </div>

            <button
                type="button"
                class="secondary-button"
                id="clear-guest-filters"
            >
                Clear filters
            </button>
        </div>

        <div id="guest-form-container"></div>

        <div class="guest-list-container">
            <div id="guest-list">
                <p>Loading guests...</p>
            </div>
        </div>
    `;

    document.getElementById("add-guest-button")
        .addEventListener("click", () => openGuestForm());

    document.getElementById("import-guests-button")
        .addEventListener("click", () => {
            document.getElementById("guest-csv-file").click();
        });

    document.getElementById("guest-csv-file")
        .addEventListener("change", handleGuestCSVUpload);

    document.getElementById("guest-search")
        .addEventListener("input", renderGuestList);

    document.getElementById("guest-tag-filter")
        .addEventListener("change", renderGuestList);

    document.getElementById("guest-group-filter")
        .addEventListener("change", renderGuestList);

    document.getElementById("clear-guest-filters")
        .addEventListener("click", () => {
            document.getElementById("guest-search").value = "";
            document.getElementById("guest-tag-filter").value = "";
            document.getElementById("guest-group-filter").value = "all";
            renderGuestList();
        });

    await loadGuests();
}

async function loadGuests() {
    const guestList = document.getElementById("guest-list");

    guestList.innerHTML = "<p>Loading guests...</p>";

    const { data, error } = await window.supabaseClient
        .from("guests")
        .select("id, first_name, last_name, search_aliases, invitation_group_id")
        .order("last_name");

    if (error) {
        guestList.innerHTML = `
            <p>Unable to load guests: ${escapeHTML(error.message)}</p>
        `;
        return;
    }

    const [tagResult, guestTagResult, groupTagResult] = await Promise.all([
        window.supabaseClient.from("tags").select("id, name").order("name"),
        window.supabaseClient.from("guest_tags").select("guest_id, tag_id"),
        window.supabaseClient.from("group_tags").select("group_id, tag_id")
    ]);

    const relationshipError =
        tagResult.error || guestTagResult.error || groupTagResult.error;

    if (relationshipError) {
        guestList.innerHTML = `
            <p>Unable to load guest tags: ${escapeHTML(relationshipError.message)}</p>
        `;
        return;
    }

    tags = tagResult.data || [];

    const guestTagMap = new Map();

    (guestTagResult.data || []).forEach(row => {
        if (!guestTagMap.has(row.guest_id)) {
            guestTagMap.set(row.guest_id, []);
        }

        guestTagMap.get(row.guest_id).push(row.tag_id);
    });

    const groupTagMap = new Map();

    (groupTagResult.data || []).forEach(row => {
        if (!groupTagMap.has(row.group_id)) {
            groupTagMap.set(row.group_id, []);
        }

        groupTagMap.get(row.group_id).push(row.tag_id);
    });

    guests = (data || []).map(guest => ({
        id: guest.id,
        firstName: guest.first_name,
        lastName: guest.last_name,
        searchAliases: guest.search_aliases || [],
        invitationGroupId: guest.invitation_group_id,
        tagIds: guest.invitation_group_id
            ? (groupTagMap.get(guest.invitation_group_id) || [])
            : (guestTagMap.get(guest.id) || []),
        linkedGuestIds: []
    }));

    const tagFilter = document.getElementById("guest-tag-filter");

    if (tagFilter) {
        const currentTag = tagFilter.value;

        tagFilter.innerHTML = `
            <option value="">All tags</option>
        ` + tags.map(tag => `
            <option value="${tag.id}">${escapeHTML(tag.name)}</option>
        `).join("");

        tagFilter.value = currentTag;
    }

    renderGuestList();
}


async function openGuestForm(guestId = null) {
    editingGuestId = guestId;

    const guest = guestId
        ? guests.find(item => item.id === guestId)
        : null;

    const availableTags = tags;

    document.getElementById("guest-form-container").innerHTML = `
        <div class="guest-form-card">
            <h3>${guest ? "Edit guest" : "Add a new guest"}</h3>

            <form id="guest-form">
                <div class="guest-form-fields">
                    <div>
                        <label for="guest-first-name">First name</label>
                        <input
                            id="guest-first-name"
                            type="text"
                            required
                            value="${guest ? escapeHTML(guest.firstName) : ""}"
                        >
                    </div>

                    <div>
                        <label for="guest-last-name">Last name</label>
                        <input
                            id="guest-last-name"
                            type="text"
                            required
                            value="${guest ? escapeHTML(guest.lastName) : ""}"
                        >
                    </div>

                    <div>
                        <label for="guest-aliases">Aliases (optional)</label>
                        <input
                            id="guest-aliases"
                            type="text"
                            placeholder="e.g. Chin, Chinna, Chinazo"
                            value="${guest ? escapeHTML((guest.searchAliases || []).join(", ")) : ""}"
                        >
                        <small>Separate multiple aliases with commas.</small>
                    </div>
                </div>

                ${guest ? `
                    <div class="event-assignment-section">
                        <p class="event-section-heading">Assigned tags — click to remove</p>
                        <div class="event-option-list">
                            ${availableTags.filter(tag =>
                                guest.tagIds.includes(tag.id)
                            ).map(tag => `
                                <button
                                    type="button"
                                    class="event-option selected"
                                    data-guest-tag="${tag.id}"
                                >
                                    ${escapeHTML(tag.name)}
                                    <span class="event-option-icon">✓</span>
                                </button>
                            `).join("")}
                        </div>
                    </div>

                    <div class="event-assignment-section">
                        <p class="event-section-heading">Other tags — click to add</p>
                        <div class="event-option-list">
                            ${availableTags.filter(tag =>
                                !guest.tagIds.includes(tag.id)
                            ).map(tag => `
                                <button
                                    type="button"
                                    class="event-option"
                                    data-guest-tag="${tag.id}"
                                >
                                    ${escapeHTML(tag.name)}
                                    <span class="event-option-icon">+</span>
                                </button>
                            `).join("")}
                        </div>
                    </div>

                    <p id="guest-tag-message" class="event-save-message"></p>
                ` : `
                    <div>
                        <label for="guest-tag">Invitation tag</label>
                        <select id="guest-tag" required>
                            <option value="">Choose a tag</option>
                            ${availableTags.map(tag => `
                                <option value="${tag.id}">
                                    ${escapeHTML(tag.name)}
                                </option>
                            `).join("")}
                        </select>
                    </div>
                `}

                <div class="guest-form-actions">
                    <button type="submit" class="primary-button">
                        ${guest ? "Save changes" : "Add guest"}
                    </button>

                    <button
                        type="button"
                        class="secondary-button"
                        id="cancel-guest"
                    >
                        Cancel
                    </button>
                </div>
            </form>
        </div>
    `;

    document.getElementById("guest-form")
        .addEventListener("submit", saveGuest);

    document.getElementById("cancel-guest")
        .addEventListener("click", closeGuestForm);

    if (guest) {
        document.querySelectorAll("[data-guest-tag]")
            .forEach(button => {
                button.addEventListener("click", () =>
                    toggleGuestTag(guest.id, button.dataset.guestTag)
                );
            });
    }
}

async function toggleGuestTag(guestId, tagId) {
    const guest = guests.find(item => item.id === guestId);
    const message = document.getElementById("guest-tag-message");

    if (!guest) return;

    const isAssigned = guest.tagIds.includes(tagId);

    if (isAssigned && guest.tagIds.length === 1) {
        message.textContent = "Every guest must have at least one tag.";
        return;
    }

    document.querySelectorAll("[data-guest-tag]")
        .forEach(button => button.disabled = true);

    message.textContent = "Saving...";

    try {
        const table = guest.invitationGroupId
            ? "group_tags"
            : "guest_tags";

        const idColumn = guest.invitationGroupId
            ? "group_id"
            : "guest_id";

        const recordId = guest.invitationGroupId || guest.id;

        let result;

        if (isAssigned) {
            result = await window.supabaseClient
                .from(table)
                .delete()
                .eq(idColumn, recordId)
                .eq("tag_id", tagId);
        } else {
            result = await window.supabaseClient
                .from(table)
                .insert({
                    [idColumn]: recordId,
                    tag_id: tagId
                });
        }

        if (result.error) throw result.error;

        await loadGuests();

        openGuestForm(guestId);

    } catch (error) {
        message.textContent = `Unable to save: ${error.message}`;
        message.style.color = "#b42318";

        document.querySelectorAll("[data-guest-tag]")
            .forEach(button => button.disabled = false);
    }
}


async function saveGuest(event) {
    event.preventDefault();

    const firstName = document.getElementById("guest-first-name")
        .value.trim();

    const lastName = document.getElementById("guest-last-name")
        .value.trim();

    const aliases = document.getElementById("guest-aliases")
        .value
        .split(",")
        .map(alias => alias.trim())
        .filter(Boolean);

    if (!firstName || !lastName) return;

    const saveButton = document.querySelector(
        "#guest-form button[type='submit']"
    );

    saveButton.disabled = true;
    saveButton.textContent = "Saving...";

    try {
        if (editingGuestId !== null) {
            const { error } = await window.supabaseClient
                .from("guests")
                .update({
                    first_name: firstName,
                    last_name: lastName,
                    search_aliases: aliases
                })
                .eq("id", editingGuestId);

            if (error) throw error;

        } else {
            const tagId = document.getElementById("guest-tag").value;

            if (!tagId) {
                throw new Error("Please select an invitation tag.");
            }

            const { error } = await window.supabaseClient.rpc(
                "create_guest_with_tag",
                {
                    p_first_name: firstName,
                    p_last_name: lastName,
                    p_tag_id: tagId,
                    p_search_aliases: aliases
                }
            );

            if (error) throw error;
        }

        closeGuestForm();
        await loadGuests();

    } catch (error) {
        alert(`Unable to save guest: ${error.message}`);

        saveButton.disabled = false;
        saveButton.textContent =
            editingGuestId !== null ? "Save changes" : "Add guest";
    }
}

function closeGuestForm() {
    editingGuestId = null;
    document.getElementById("guest-form-container").innerHTML = "";
}

function renderGuestList() {
    const searchInput = document.getElementById("guest-search");
    const guestList = document.getElementById("guest-list");

    if (!searchInput || !guestList) return;

    const search = searchInput.value.trim().toLowerCase();

    const selectedTagId =
        document.getElementById("guest-tag-filter")?.value || "";

    const groupFilter =
        document.getElementById("guest-group-filter")?.value || "all";

    const filteredGuests = guests.filter(guest => {
        const fullName =
            `${guest.firstName} ${guest.lastName}`.toLowerCase();

        const aliases = (guest.searchAliases || [])
            .join(" ")
            .toLowerCase();

        const matchesSearch =
            !search ||
            fullName.includes(search) ||
            aliases.includes(search);

        const matchesTag =
            !selectedTagId ||
            (guest.tagIds || []).includes(selectedTagId);

        const isGrouped = Boolean(guest.invitationGroupId);

        const matchesGroup =
            groupFilter === "all" ||
            (groupFilter === "grouped" && isGrouped) ||
            (groupFilter === "standalone" && !isGrouped);

        return matchesSearch && matchesTag && matchesGroup;
    });

    document.getElementById("guest-count").textContent =
        `(${filteredGuests.length} of ${guests.length})`;

    if (filteredGuests.length === 0) {
        guestList.innerHTML = `
            <div class="guest-empty-state">
                <h3>
                    ${guests.length === 0
                        ? "No guests added yet"
                        : "No matching guests"}
                </h3>

                <p>
                    ${guests.length === 0
                        ? "Start building your wedding guest list by adding your first guest."
                        : "Try changing your search or filters."}
                </p>
            </div>
        `;
        return;
    }

    guestList.innerHTML = `
        <div class="guest-table">
            <div class="guest-table-header">
                <span>Guest name</span>
                <span>Linked guests</span>
                <span>Actions</span>
            </div>

            ${filteredGuests.map(guest => {
                const linkedCount = guest.invitationGroupId
                    ? guests.filter(item =>
                        item.invitationGroupId === guest.invitationGroupId &&
                        item.id !== guest.id
                    ).length
                    : 0;

                return `
                    <div class="guest-table-row">
                        <strong>
                            ${escapeHTML(guest.firstName)}
                            ${escapeHTML(guest.lastName)}
                        </strong>

                        <span>
                            ${linkedCount === 0
                                ? "None"
                                : `${linkedCount} linked`}
                        </span>

                        <div class="guest-actions">
                            <button
                                class="text-button"
                                data-action="link"
                                data-id="${guest.id}"
                            >Link</button>

                            <button
                                class="text-button"
                                data-action="edit"
                                data-id="${guest.id}"
                            >Edit</button>

                            <button
                                class="text-button delete-button"
                                data-action="delete"
                                data-id="${guest.id}"
                            >Delete</button>
                        </div>
                    </div>
                `;
            }).join("")}
        </div>
    `;

    guestList.querySelectorAll("button").forEach(button => {
        button.addEventListener("click", () => {
            const id = button.dataset.id;
            const action = button.dataset.action;

            if (action === "edit") openGuestForm(id);
            if (action === "delete") deleteGuest(id);
            if (action === "link") openLinkGuests(id);
        });
    });
}

async function deleteGuest(id) {
    const guest = guests.find(item => item.id === id);
    if (!guest) return;

    const confirmed = confirm(
        `Delete ${guest.firstName} ${guest.lastName}? This cannot be undone.`
    );

    if (!confirmed) return;

    const { error } = await window.supabaseClient
        .from("guests")
        .delete()
        .eq("id", id);

    if (error) {
        alert(`Unable to delete guest: ${error.message}`);
        return;
    }

    await loadGuests();
}
async function openLinkGuests(id) {
    const guest = guests.find(item => item.id === id);
    if (!guest) return;

    const currentGroupId = guest.invitationGroupId || null;

    const currentMembers = currentGroupId
        ? guests.filter(item => item.invitationGroupId === currentGroupId)
        : [guest];

    const selectedIds = new Set(
        currentMembers.map(item => item.id)
    );

    document.getElementById("guest-form-container").innerHTML = `
        <div class="guest-form-card">
            <h3>
                ${currentGroupId
                    ? "Manage invitation group"
                    : "Create invitation group"}
            </h3>

            <p>
                ${currentGroupId
                    ? `Add standalone guests to the invitation shared by <strong>${escapeHTML(guest.firstName)} ${escapeHTML(guest.lastName)}</strong>. Existing group members will stay together.`
                    : `Select the guests who should share an invitation with <strong>${escapeHTML(guest.firstName)} ${escapeHTML(guest.lastName)}</strong>.`}
            </p>

            <div class="link-guest-search">
                <label for="link-guest-search">
                    Find standalone guests
                </label>

                <input
                    type="search"
                    id="link-guest-search"
                    placeholder="Search by first name or surname..."
                    autocomplete="off"
                >

                <div id="link-guest-results"></div>
            </div>

            <div class="selected-linked-guests">
                <h4>Guests in this invitation</h4>
                <div id="link-selected-guests"></div>
            </div>

            <p class="muted-text" id="link-group-note">
                ${currentGroupId
                    ? "New guests will be added to this existing invitation group."
                    : "A group name will be generated automatically from the selected guests' names."}
            </p>

            <div class="guest-form-actions">
                <button
                    type="button"
                    class="primary-button"
                    id="save-guest-group"
                >
                    Save invitation group
                </button>

                <button
                    type="button"
                    class="secondary-button"
                    id="cancel-guest-group"
                >
                    Cancel
                </button>
            </div>
        </div>
    `;

    const searchInput = document.getElementById("link-guest-search");
    const resultsContainer = document.getElementById("link-guest-results");
    const selectedContainer = document.getElementById("link-selected-guests");
    const saveButton = document.getElementById("save-guest-group");

    function renderSelectedGuests() {
    const selectedGuests = guests.filter(item =>
        selectedIds.has(item.id)
    );

    selectedContainer.innerHTML = selectedGuests.map(item => {
        const isExistingGroupMember =
            currentGroupId && item.invitationGroupId === currentGroupId;

        return `
            <div class="linked-guest-chip">
                <span>
                    ${escapeHTML(item.firstName)}
                    ${escapeHTML(item.lastName)}
                </span>

                ${item.id === guest.id ? "" : `
                    <button
                        type="button"
                        class="remove-linked-guest"
                        data-${isExistingGroupMember
                            ? "detach-guest"
                            : "remove-guest"}="${item.id}"
                        aria-label="Remove ${escapeHTML(item.firstName)} ${escapeHTML(item.lastName)}"
                        title="Remove guest"
                    >×</button>
                `}
            </div>
        `;
    }).join("");

    selectedContainer
        .querySelectorAll("[data-remove-guest]")
        .forEach(button => {
            button.addEventListener("click", () => {
                selectedIds.delete(button.dataset.removeGuest);
                renderSelectedGuests();
                renderSearchResults();
            });
        });

    selectedContainer
        .querySelectorAll("[data-detach-guest]")
        .forEach(button => {
            button.addEventListener("click", async () => {
                const memberId = button.dataset.detachGuest;
                const member = guests.find(item => item.id === memberId);

                if (!member) return;

                const confirmed = confirm(
                    `Remove ${member.firstName} ${member.lastName} from this invitation group? They will become a standalone guest and keep the group's current tags.`
                );

                if (!confirmed) return;

                button.disabled = true;

                const { error } = await window.supabaseClient.rpc(
                    "remove_guest_from_invitation_group",
                    { p_guest_id: memberId }
                );

                if (error) {
                    alert(`Unable to remove guest: ${error.message}`);
                    button.disabled = false;
                    return;
                }

                await loadGuests();

                const remainingMember = guests.find(item =>
                    item.invitationGroupId === currentGroupId
                );

                if (remainingMember) {
                    await openLinkGuests(remainingMember.id);
                } else {
                    closeGuestForm();
                }

                alert(
                    `${member.firstName} ${member.lastName} is now a standalone guest.`
                );
            });
        });
}

    function renderSearchResults() {
        const query = searchInput.value.trim().toLowerCase();

        if (!query) {
            resultsContainer.innerHTML = `
                <p class="muted-text">Search for a guest to add.</p>
            `;
            return;
        }

        const matches = guests.filter(item => {
            const fullName =
                `${item.firstName} ${item.lastName}`.toLowerCase();

            return !item.invitationGroupId &&
                !selectedIds.has(item.id) &&
                fullName.includes(query);
        });

        if (!matches.length) {
            resultsContainer.innerHTML = `
                <p class="muted-text">
                    No available standalone guests found.
                </p>
            `;
            return;
        }

        resultsContainer.innerHTML = matches.map(item => `
            <button
                type="button"
                class="link-search-result"
                data-add-guest="${item.id}"
            >
                <span>
                    ${escapeHTML(item.firstName)}
                    ${escapeHTML(item.lastName)}
                </span>
                <span>+ Add</span>
            </button>
        `).join("");

        resultsContainer
            .querySelectorAll("[data-add-guest]")
            .forEach(button => {
                button.addEventListener("click", () => {
                    selectedIds.add(button.dataset.addGuest);
                    searchInput.value = "";
                    renderSelectedGuests();
                    renderSearchResults();
                });
            });
    }

    searchInput.addEventListener("input", renderSearchResults);

    document.getElementById("cancel-guest-group")
        .addEventListener("click", closeGuestForm);

    saveButton.addEventListener("click", async () => {
        if (selectedIds.size < 2) {
            alert(
                "Select at least two guests to create an invitation group."
            );
            return;
        }

        saveButton.disabled = true;
        saveButton.textContent = "Saving...";

        const { error } = await window.supabaseClient.rpc("link_guests", {
            p_guest_ids: Array.from(selectedIds),
            p_existing_group_id: currentGroupId
        });

        if (error) {
            alert(`Unable to save invitation group: ${error.message}`);
            saveButton.disabled = false;
            saveButton.textContent = "Save invitation group";
            return;
        }

        closeGuestForm();
        await loadGuests();
        alert("Invitation group saved successfully.");
    });

    renderSelectedGuests();
    renderSearchResults();
}


async function renderEventsPage() {
    dashboardContent.innerHTML = `
        <div class="welcome-section">
            <h2>Tag assignments</h2>
            <p>Select which events each guest category is invited to.</p>
        </div>

        <div id="event-management-list">
            <p>Loading invitations...</p>
        </div>
    `;

    const container = document.getElementById("event-management-list");

    const [eventResult, tagResult, assignmentResult] =
        await Promise.all([
            window.supabaseClient
                .from("events")
                .select("id, event_name")
                .order("event_name"),

            window.supabaseClient
                .from("tags")
                .select("id, name")
                .order("name"),

            window.supabaseClient
                .from("tag_events")
                .select("event_id, tag_id")
        ]);
 
    const error =
        eventResult.error ||
        tagResult.error ||
        assignmentResult.error;

    if (error) {
        container.innerHTML = `
            <p>Unable to load invitations:
                ${escapeHTML(error.message)}
            </p>
        `;
        return;
    }

    const events = eventResult.data || [];
    const availableTags = tagResult.data || [];
    const assignments = assignmentResult.data || [];

    if (!events.length || !availableTags.length) {
        container.innerHTML = "<p>No events or guest tags found.</p>";
        return;
    }

    const assignedByTag = new Map();

    availableTags.forEach(tag => {
        assignedByTag.set(
            tag.id,
            new Set(
                assignments
                    .filter(item => item.tag_id === tag.id)
                    .map(item => item.event_id)
            )
        );
    });

    function renderTagCard(tag) {
        const assignedIds = assignedByTag.get(tag.id);

        const assignedEvents = events.filter(event =>
            assignedIds.has(event.id)
        );

        const availableEvents = events.filter(event =>
            !assignedIds.has(event.id)
        );

        return `
            <div class="guest-form-card event-card">
                <h3>${escapeHTML(tag.name)}</h3>

                <div class="event-assignment-section">
                    <p class="event-section-heading">Invited to</p>

                    <div class="event-option-list">
                        ${assignedEvents.length
                            ? assignedEvents.map(event => `
                                <button
                                    type="button"
                                    class="event-option selected"
                                    data-tag-id="${tag.id}"
                                    data-event-id="${event.id}"
                                >
                                    ${escapeHTML(event.event_name)}
                                    <span class="event-option-icon">✓</span>
                                </button>
                            `).join("")
                            : `<p class="muted-text">No events selected yet.</p>`
                        }
                    </div>
                </div>

                <div class="event-assignment-section">
                    <p class="event-section-heading">Other events — click to add</p>

                    <div class="event-option-list">
                        ${availableEvents.length
                            ? availableEvents.map(event => `
                                <button
                                    type="button"
                                    class="event-option"
                                    data-tag-id="${tag.id}"
                                    data-event-id="${event.id}"
                                >
                                    ${escapeHTML(event.event_name)}
                                    <span class="event-option-icon">+</span>
                                </button>
                            `).join("")
                            : `<p class="muted-text">All events selected.</p>`
                        }
                    </div>
                </div>

                <p
                    class="event-save-message"
                    id="tag-message-${tag.id}"
                    aria-live="polite"
                ></p>
            </div>
        `;
    }

    function renderAllTagCards() {
        container.innerHTML = availableTags
            .map(tag => renderTagCard(tag))
            .join("");

        container.querySelectorAll("[data-tag-id]")
            .forEach(button => {
                button.addEventListener("click", async () => {
                    const tagId = button.dataset.tagId;
                    const eventId = button.dataset.eventId;

                    const assignedIds = assignedByTag.get(tagId);
                    const isCurrentlyAssigned = assignedIds.has(eventId);

                    const message = document.getElementById(
                        `tag-message-${tagId}`
                    );

                    button.disabled = true;
                    message.textContent = "Saving...";

                    try {
                        if (isCurrentlyAssigned) {
                            const { error } = await window.supabaseClient
                                .from("tag_events")
                                .delete()
                                .eq("tag_id", tagId)
                                .eq("event_id", eventId);

                            if (error) throw error;

                            assignedIds.delete(eventId);

                        } else {
                            const { error } = await window.supabaseClient
                                .from("tag_events")
                                .insert({
                                    tag_id: tagId,
                                    event_id: eventId
                                });

                            if (error) throw error;

                            assignedIds.add(eventId);
                        }

                        renderAllTagCards();

                    } catch (error) {
                        message.textContent =
                            `Unable to save: ${error.message}`;
                        message.style.color = "#b42318";
                        button.disabled = false;
                    }
                });
            });
    }

    renderAllTagCards();
}

async function renderTagsPage() {
    dashboardContent.innerHTML = `
        <div class="welcome-section">
            <h2>Tag groups</h2>
            <p>
                Create categories to organise guests and manage their invitations.
            </p>
        </div>

        <div class="guest-toolbar">
            <div>
                <h3>All tags <span id="tag-count">(0)</span></h3>
                <p>Use tags to organise your guest list.</p>
            </div>

            <button class="primary-button" id="add-tag-button">
                + Add tag
            </button>
        </div>

        <div id="tag-form-container"></div>

        <div class="guest-list-container">
            <div id="tag-list"></div>
        </div>
    `;

    document.getElementById("add-tag-button")
        .addEventListener("click", () => openTagForm());

    await loadTags();
}

async function loadTags() {
    const tagList = document.getElementById("tag-list");

    tagList.innerHTML = "<p>Loading tags...</p>";

    const { data, error } = await window.supabaseClient
        .from("tags")
        .select("id, name, description")
        .order("name");

    if (error) {
        tagList.innerHTML = `
            <p>Unable to load tags: ${escapeHTML(error.message)}</p>
        `;
        return;
    }

    tags = data || [];
    renderTagList();
}

function openTagForm(tagId = null) {
    editingTagId = tagId;

    const tag = tagId
        ? tags.find(item => item.id === tagId)
        : null;

    document.getElementById("tag-form-container").innerHTML = `
        <div class="guest-form-card">
            <h3>${tag ? "Edit tag" : "Add a new tag"}</h3>

            <form id="tag-form">
                <div>
                    <label for="tag-name">Tag name</label>

                    <input
                        id="tag-name"
                        type="text"
                        required
                        maxlength="100"
                        value="${tag ? escapeHTML(tag.name) : ""}"
                    >
                </div>

                <div>
                    <label for="tag-description">
                        Description (optional)
                    </label>

                    <input
                        id="tag-description"
                        type="text"
                        value="${tag ? escapeHTML(tag.description || "") : ""}"
                    >
                </div>

                <div class="guest-form-actions">
                    <button type="submit" class="primary-button">
                        ${tag ? "Save changes" : "Create tag"}
                    </button>

                    <button
                        type="button"
                        class="secondary-button"
                        id="cancel-tag"
                    >
                        Cancel
                    </button>
                </div>
            </form>
        </div>
    `;

    document.getElementById("tag-form")
        .addEventListener("submit", saveTag);

    document.getElementById("cancel-tag")
        .addEventListener("click", closeTagForm);
}

async function saveTag(event) {
    event.preventDefault();

    const name = document.getElementById("tag-name").value.trim();

    const description = document.getElementById("tag-description")
        .value.trim();

    if (!name) return;

    const saveButton = document.querySelector(
        "#tag-form button[type='submit']"
    );

    saveButton.disabled = true;
    saveButton.textContent = "Saving...";

    const tagData = {
        name,
        description: description || null
    };

    let result;

    if (editingTagId) {
        result = await window.supabaseClient
            .from("tags")
            .update(tagData)
            .eq("id", editingTagId);
    } else {
        result = await window.supabaseClient
            .from("tags")
            .insert(tagData);
    }

    if (result.error) {
        alert(`Unable to save tag: ${result.error.message}`);

        saveButton.disabled = false;
        saveButton.textContent =
            editingTagId ? "Save changes" : "Create tag";

        return;
    }

    closeTagForm();
    await loadTags();
}

function closeTagForm() {
    editingTagId = null;

    const container = document.getElementById("tag-form-container");

    if (container) {
        container.innerHTML = "";
    }
}
function renderTagList() {
    document.getElementById("tag-count").textContent =
        `(${tags.length})`;

    const tagList = document.getElementById("tag-list");

    if (tags.length === 0) {
        tagList.innerHTML = `
            <div class="guest-empty-state">
                <h3>No tags created yet</h3>
                <p>
                    Create your first tag to start organising your invitations.
                </p>
            </div>
        `;
        return;
    }

    tagList.innerHTML = `
        <div class="guest-table">
            <div class="guest-table-header">
                <span>Tag name</span>
                <span>Description</span>
                <span>Actions</span>
            </div>

            ${tags.map(tag => `
                <div class="guest-table-row">
                    <strong>${escapeHTML(tag.name)}</strong>

                    <span>${escapeHTML(tag.description || "—")}</span>

                    <div class="guest-actions">
                        <button
                            class="text-button"
                            data-tag-action="edit"
                            data-id="${tag.id}"
                        >Edit</button>

                        <button
                            class="text-button delete-button"
                            data-tag-action="delete"
                            data-id="${tag.id}"
                        >Delete</button>
                    </div>
                </div>
            `).join("")}
        </div>
    `;

    tagList.querySelectorAll("[data-tag-action]")
        .forEach(button => {
            button.addEventListener("click", () => {
                const tagId = button.dataset.id;
                const action = button.dataset.tagAction;

                if (action === "edit") openTagForm(tagId);
                if (action === "delete") deleteTag(tagId);
            });
        });
}

async function deleteTag(tagId) {
    const tag = tags.find(item => item.id === tagId);
    if (!tag) return;

    if (!confirm(`Delete the "${tag.name}" tag?`)) return;

    const { error } = await window.supabaseClient
        .from("tags")
        .delete()
        .eq("id", tagId);

    if (error) {
        alert(`Unable to delete this tag: ${error.message}`);
        return;
    }

    await loadTags();
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

navLinks.forEach(link => {
    link.addEventListener("click", event => {
        event.preventDefault();
        showPage(link.dataset.page);
    });
});

async function handleGuestCSVUpload(event) {
    const file = event.target.files[0];

    if (!file) return;

    if (!window.Papa) {
        alert(
            "CSV parser could not load. Please refresh the dashboard and try again."
        );

        event.target.value = "";
        return;
    }

    Papa.parse(file, {
        header: true,
        skipEmptyLines: true,

        complete: async function (results) {
            try {
                const rows = results.data;

                const requiredColumns = [
                    "First",
                    "Last",
                    "Alias",
                    "Tag"
                ];

                const headers = results.meta.fields || [];

                const missingColumns = requiredColumns.filter(
                    column => !headers.includes(column)
                );

                if (missingColumns.length) {
                    throw new Error(
                        `Missing required columns: ${missingColumns.join(", ")}`
                    );
                }

                const { data: availableTags, error: tagError } =
                    await window.supabaseClient
                        .from("tags")
                        .select("id, name");

                if (tagError) throw tagError;

                const tagLookup = new Map(
                    availableTags.map(tag => [
                        tag.name.trim().toLowerCase(),
                        tag.id
                    ])
                );

                const guestsToImport = [];
                const problems = [];

                rows.forEach((row, index) => {
                    const firstName = (row.First || "").trim();
                    const lastName = (row.Last || "").trim();
                    const alias = (row.Alias || "").trim();
                    const tagName = (row.Tag || "").trim();

                    if (!firstName || !lastName) {
                        return;
                    }

                    const tagId = tagLookup.get(tagName.toLowerCase());

                    if (!tagId) {
                        problems.push(
                            `Row ${index + 2}: Unknown tag "${tagName}"`
                        );
                        return;
                    }

                    guestsToImport.push({
                        first_name: firstName,
                        last_name: lastName,
                        search_aliases: alias ? [alias] : [],
                        tag_id: tagId
                    });
                });

                if (problems.length) {
                    throw new Error(
                        "Some guests have tags that could not be matched:\n\n" +
                        problems.join("\n")
                    );
                }

                if (!guestsToImport.length) {
                    throw new Error("No valid guests found in the CSV.");
                }

                const confirmed = confirm(
                    `Ready to import ${guestsToImport.length} guests.\n\n` +
                    "Incomplete names will be skipped.\n\n" +
                    "Would you like to continue?"
                );

                if (!confirmed) return;

                const { data, error } = await window.supabaseClient.rpc(
                    "bulk_import_guests",
                    {
                        p_guests: guestsToImport
                    }
                );

                if (error) throw error;

                alert(`Successfully imported ${data} guests.`);

                await loadGuests();

            } catch (error) {
                alert(`Import failed:\n\n${error.message}`);
            } finally {
                event.target.value = "";
            }
        },

        error: function (error) {
            alert(`Unable to read CSV: ${error.message}`);
            event.target.value = "";
        }
    });
}