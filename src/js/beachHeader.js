//--------------------------------------------------
// Beach Header Widget
//--------------------------------------------------

function initializeBeachHeader() {
    document.getElementById("dashboardUseLocation")?.addEventListener("click", useDashboardGps);

    const beachName = document.getElementById("dashboardLocationName");

    if (beachName) {
        beachName.textContent = "No beach selected";
    }

}


function updateBeachHeader(beach) {

    const beachName = document.getElementById("dashboardLocationName");

    if (!beachName) return;

    beachName.textContent = beach.name;
    document.getElementById("dashboardUseLocation")?.setAttribute("aria-pressed", String(Boolean(beach.isGps)));
    document.getElementById("dashboardLocationCredit").hidden = !beach.isGps;

}
