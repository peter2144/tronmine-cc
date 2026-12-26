const walletDialog = document.querySelector("#wallet-dialog");
const walletStatus = document.querySelector("#wallet-status");
const dashboard = document.querySelector("#dashboard");

document.querySelectorAll("[data-open-login]").forEach((button) => {
  button.addEventListener("click", () => walletDialog.showModal());
});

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
