const walletDialog = document.querySelector("#wallet-dialog");
const walletStatus = document.querySelector("#wallet-status");
const dashboard = document.querySelector("#dashboard");

document.querySelectorAll("[data-open-login]").forEach((button) => {
  button.addEventListener("click", () => walletDialog.showModal());
});

void loadPlanCatalog();

async function loadPlanCatalog() {
  const status = document.querySelector("#backend-status");
  const message = document.querySelector("#backend-message");

  if (["localhost", "127.0.0.1"].includes(window.location.hostname)) {
    status.textContent = "Local preview · Supabase not connected";
    message.textContent =
      "The public plan catalog connects after deployment to Vercel with Supabase environment variables.";
    return;
  }

  try {
    const configResponse = await fetch("/api/config", {
      headers: { Accept: "application/json" },
    });
    if (!configResponse.ok) {
      throw new Error("Supabase is not configured for this deployment.");
    }

    const { supabaseUrl, supabaseAnonKey } = await configResponse.json();
    const plansUrl = new URL("/rest/v1/plan_catalog", supabaseUrl);
    plansUrl.search = new URLSearchParams({
      select: "id,name,activation_amount,mining_power,duration_days",
      active: "eq.true",
      order: "activation_amount.asc",
    }).toString();

    const plansResponse = await fetch(plansUrl, {
      headers: { apikey: supabaseAnonKey, Accept: "application/json" },
    });
    if (!plansResponse.ok) {
      throw new Error("Supabase could not return the public plan catalog.");
    }

    const plans = await plansResponse.json();
    if (!Array.isArray(plans)) {
      throw new Error("Supabase returned an invalid plan catalog.");
    }
    renderPlans(plans);
    status.textContent = "Supabase connected · public plan catalog live";
    message.textContent =
      "Signed wallet authentication, mining-pool ingestion, and account activity are not enabled.";
  } catch (error) {
    status.textContent = "Supabase is not connected";
    message.textContent = error.message;
  }
}

function renderPlans(plans) {
  const publicGrid = document.querySelector(".plan-grid");
  const portalGrid = document.querySelector("#portal-plan-grid");
  publicGrid.replaceChildren();
  portalGrid.replaceChildren();

  plans.forEach((plan, index) => {
    const amount = Number(plan.activation_amount);
    const miningPower = Number(plan.mining_power);
    const duration = Number(plan.duration_days);
    if (
      !plan.id ||
      !plan.name ||
      !Number.isFinite(amount) ||
      !Number.isFinite(miningPower) ||
      !Number.isInteger(duration)
    ) {
      throw new Error("Supabase returned invalid plan details.");
    }

    const card = document.createElement("article");
    card.className = `plan-card${index === 1 ? " plan-highlight" : ""}`;
    if (index === 1) {
      const badge = document.createElement("div");
      badge.className = "plan-badge";
      badge.textContent = "POPULAR";
      card.append(badge);
    }

    const top = document.createElement("div");
    top.className = "plan-top";
    const name = document.createElement("span");
    name.textContent = plan.name.toUpperCase();
    const symbol = document.createElement("span");
    symbol.className = "plan-symbol";
    symbol.textContent = "◈";
    top.append(name, symbol);

    const heading = document.createElement("h3");
    heading.append(document.createTextNode(formatAmount(amount)));
    const unit = document.createElement("small");
    unit.textContent = " TRX";
    heading.append(unit);
    const caption = document.createElement("p");
    caption.className = "plan-caption";
    caption.textContent = "Plan activation amount";

    const rule = document.createElement("div");
    rule.className = "plan-rule";
    card.append(top, heading, caption, rule);
    card.append(
      createPlanFact("Mining power", `${formatAmount(miningPower)} HP`),
      createPlanFact("Reward model", "Variable"),
      createPlanFact("Term", `${duration} days`),
    );

    const button = document.createElement("button");
    button.className = `button ${index === 1 ? "button-primary" : "button-outline"}`;
    button.type = "button";
    button.textContent = "View plan";
    button.addEventListener("click", () => walletDialog.showModal());
    card.append(button);
    publicGrid.append(card);

    const portalCard = document.createElement("article");
    portalCard.className = "portal-plan";
    const portalName = document.createElement("span");
    portalName.textContent = plan.name.toUpperCase();
    const portalAmount = document.createElement("b");
    portalAmount.textContent = `${formatAmount(amount)} TRX`;
    const details = document.createElement("small");
    details.textContent =
      `${formatAmount(miningPower)} HP · ${duration} days · variable rewards`;
    portalCard.append(portalName, portalAmount, details);
    portalGrid.append(portalCard);
  });
}

function createPlanFact(label, value) {
  const fact = document.createElement("div");
  fact.className = "plan-fact";
  const factLabel = document.createElement("span");
  factLabel.textContent = label;
  const factValue = document.createElement("b");
  factValue.textContent = value;
  fact.append(factLabel, factValue);
  return fact;
}

function formatAmount(amount) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 }).format(amount);
}

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => showView(button.dataset.view));
});

function showView(view) {
  document.querySelectorAll(".view-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.panel === view);
  });
  document.querySelectorAll(".side-link[data-view]").forEach((link) => {
    link.classList.toggle("active", link.dataset.view === view);
  });
  const activeButton = document.querySelector(`.side-link[data-view="${view}"]`);
  const title = activeButton?.textContent.trim().replace(/^[^A-Za-z]+/, "") ?? "Overview";
  document.querySelector("#dashboard-title").textContent = title;
}

document.querySelector("#connect-wallet").addEventListener("click", async () => {
  walletStatus.textContent = "Looking for TronLink…";
  if (!window.tronLink?.request) {
    walletStatus.textContent = "TronLink was not detected. Install or enable the official wallet extension, then try again.";
    return;
  }

  try {
    const response = await window.tronLink.request({ method: "tron_requestAccounts" });
    if (response?.code && response.code !== 200) {
      walletStatus.textContent = "Wallet connection was not approved. You can close this window and try again.";
      return;
    }

    const address = window.tronWeb?.defaultAddress?.base58;
    if (!address || !window.tronWeb.isAddress?.(address)) {
      walletStatus.textContent = "The wallet did not provide a valid TRON address. No account data was accessed.";
      return;
    }

    document.querySelector("#wallet-address").textContent =
      `${address.slice(0, 7)}…${address.slice(-6)} · read-only`;
    walletStatus.textContent =
      "Wallet connected read-only. Signed account authentication is not configured, so no private account data or actions are available.";
    dashboard.hidden = false;
    walletDialog.close();
    dashboard.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    if (error?.code === 4001) {
      walletStatus.textContent = "Wallet connection was rejected.";
      return;
    }
    walletStatus.textContent = "Could not connect to TronLink. Check that the wallet is unlocked and try again.";
  }
});
