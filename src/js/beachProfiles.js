const BEACH_PROFILES_STORAGE_KEY = useCataloguePreview
    ? "praiasDePortugalCataloguePreviewBeachProfiles" : nationalPreviewStorageKey("praiasDePortugalBeachProfiles");

function loadBeachProfiles() {
    try {
        const stored = JSON.parse(readCatalogueStorage(BEACH_PROFILES_STORAGE_KEY));
        if (Array.isArray(stored)) {
            return stored.filter(profile => typeof profile?.name === "string" && profile.name.trim() &&
                profile.filters && typeof profile.filters.modes === "object" && profile.filters.modes !== null)
                .map(({name, filters}) => ({name, filters}));
        }
    } catch (error) {
        // A missing or unreadable profile list starts empty.
    }
    return [];
}

function initializeBeachProfiles(filters) {
    const select = document.getElementById("beachProfileSelect");
    const name = document.getElementById("beachProfileName");
    const apply = document.getElementById("applyBeachProfile");
    const update = document.getElementById("updateBeachProfile");
    const remove = document.getElementById("deleteBeachProfile");
    const status = document.getElementById("beachProfileStatus");
    const recallStatus = document.getElementById("beachProfileRecallStatus");
    const dialog = document.getElementById("beachProfileConfirm");
    const dialogTitle = document.getElementById("beachProfileConfirmTitle");
    const dialogName = document.getElementById("beachProfileConfirmName");
    const confirmButton = document.getElementById("confirmBeachProfileAction");
    let confirmAction;
    let activeName = "";
    let activeFilters = "";

    function showConfirmation(profileName, question, actionLabel, action) {
        dialogTitle.dataset.i18n = question;
        dialogTitle.textContent = translate(question);
        dialogName.textContent = profileName;
        confirmButton.dataset.i18n = actionLabel;
        confirmButton.textContent = translate(actionLabel);
        confirmAction = action;
        dialog.showModal();
    }

    document.getElementById("cancelBeachProfileAction").addEventListener("click", () => {
        confirmAction = null;
        dialog.close();
    });
    dialog.addEventListener("cancel", () => { confirmAction = null; });
    confirmButton.addEventListener("click", () => {
        const action = confirmAction;
        confirmAction = null;
        dialog.close();
        action?.();
    });

    function showStatus(key, target = status) {
        for (const message of [status, recallStatus]) {
            const visible = message === target && !!key;
            if (visible) message.dataset.i18n = key;
            else delete message.dataset.i18n;
            message.hidden = !visible;
            message.textContent = visible ? translate(key) : "";
        }
    }

    function renderUpdate() {
        update.hidden = !select.value || select.value !== activeName ||
            JSON.stringify(filters.readProfile()) === activeFilters;
    }

    function renderProfiles(profiles, selectedName = "") {
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.dataset.i18n = "beachProfileChoose";
        placeholder.textContent = translate("beachProfileChoose");
        select.replaceChildren(placeholder);
        for (const profile of profiles) addOption(select, profile.name, profile.name);
        select.disabled = profiles.length === 0;
        select.value = selectedName;
        apply.disabled = remove.disabled = !select.value;
        renderUpdate();
    }

    function saveProfiles(profiles, selectedName, message, target, savedFilters) {
        try {
            localStorage.setItem(BEACH_PROFILES_STORAGE_KEY, JSON.stringify(profiles));
        } catch (error) {
            showStatus("beachProfileStorageError", target);
            return;
        }
        if (savedFilters) {
            activeName = selectedName;
            activeFilters = JSON.stringify(savedFilters);
        } else if (!profiles.some(profile => profile.name === activeName)) {
            activeName = activeFilters = "";
        }
        renderProfiles(profiles, selectedName);
        showStatus(message, target);
    }

    function replaceProfile(profileName, savedFilters, target) {
        const profiles = loadBeachProfiles();
        const index = profiles.findIndex(profile => profile.name === profileName);
        if (index < 0) return;
        profiles[index] = {name: profileName, filters: savedFilters};
        saveProfiles(profiles, profileName, "beachProfileUpdated", target, savedFilters);
    }

    function saveProfile() {
        const profileName = name.value.trim();
        if (!profileName) {
            showStatus("beachProfileNameRequired");
            return;
        }
        const profiles = loadBeachProfiles();
        const existing = profiles.find(profile => profile.name.toLowerCase() === profileName.toLowerCase());
        const savedFilters = filters.readProfile();
        if (existing) {
            showStatus(null);
            showConfirmation(existing.name, "beachProfileReplaceQuestion", "beachProfileReplace",
                () => replaceProfile(existing.name, savedFilters, status));
            return;
        }
        profiles.push({name: profileName, filters: savedFilters});
        saveProfiles(profiles, profileName, "beachProfileSaved", status, savedFilters);
    }

    select.addEventListener("change", () => {
        apply.disabled = remove.disabled = !select.value;
        renderUpdate();
        showStatus(null);
    });
    document.getElementById("saveBeachProfile").addEventListener("click", saveProfile);
    update.addEventListener("click", () => {
        if (!update.hidden) replaceProfile(select.value, filters.readProfile(), recallStatus);
    });
    remove.addEventListener("click", () => {
        const profileName = select.value;
        if (!profileName) return;
        showStatus(null);
        showConfirmation(profileName, "beachProfileDeleteQuestion", "beachProfileDelete", () => {
            const profiles = loadBeachProfiles().filter(profile => profile.name !== profileName);
            saveProfiles(profiles, "", "beachProfileDeleted", recallStatus);
        });
    });
    apply.addEventListener("click", () => {
        const profile = loadBeachProfiles().find(item => item.name === select.value);
        if (!profile) return;
        filters.applyProfile(profile.filters);
        activeName = profile.name;
        activeFilters = JSON.stringify(filters.readProfile());
        renderUpdate();
        showStatus("beachProfileApplied", recallStatus);
    });
    filters.onReset(() => {
        activeName = activeFilters = "";
        select.value = "";
        apply.disabled = remove.disabled = true;
        renderUpdate();
        showStatus(null);
    });
    filters.onChange(renderUpdate);
    renderProfiles(loadBeachProfiles());
}
