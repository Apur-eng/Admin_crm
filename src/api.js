const base = (import.meta.env?.VITE_API_BASE_URL || "/api").replace(/\/$/, "");
const key = encodeURIComponent;

async function request(path, method = "GET", data) {
  const multipart = data instanceof FormData;
  const response = await fetch(base + path, {
    method,
    credentials: "include",
    headers: data && !multipart ? { "Content-Type": "application/json" } : {},
    body: multipart ? data : JSON.stringify(data),
  });
  if (response.status === 204) return null;
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) {
    const err = new Error(
      body?.error?.message ||
        body?.detail ||
        "Unable to reach the CRM API (" + response.status + ").",
    );
    err.status = response.status;
    throw err;
  }
  return body;
}
const post = (path, data) => request(path, "POST", data);
const patch = (path, data) => request(path, "PATCH", data);
export const api = {
  async load() {
    const db = await request("/workspace");
    if (!["admin", "telecaller"].includes(db.session?.role))
      throw Error("Invalid CRM session.");
    return db;
  },
  auth: {
    me: () => request("/auth/me"),
    login: async ({ identifier, password }) => {
      const { session } = await post("/auth/login", {
        identifier,
        password,
        role: "admin",
      });
      if (session?.role !== "admin") {
        await post("/auth/logout");
        throw Error("An administrator account is required.");
      }
      return session;
    },
    logout: () => post("/auth/logout"),
    requestPasswordReset: (identifier) =>
      post("/auth/forgot-password", { identifier }),
  },
  async parse(file) {
    const form = new FormData();
    form.append("file", file);
    return post("/imports/parse", form);
  },
};

function version(db, id) {
  return db.leads.find((l) => l.id === id).version;
}
export const updateLeadDetails = (db, id, data) =>
  patch("/leads/" + key(id), { ...data, version: version(db, id) });
export const submitUpdate = (db, id, data) =>
  post("/leads/" + key(id) + "/call-updates", {
    ...data,
    version: version(db, id),
  });
export const assign = (db, plan) => {
  const previous = new Map(db.leads.map((l) => [l.id, l.owner || null]));
  return post("/leads/assign", {
    assignments: plan.map(({ id, owner }) => ({
      id,
      owner,
      previous: previous.get(id),
    })),
  });
};
export const unassignLeads = (_, leadIds, reason) =>
  post("/leads/unassign", { leadIds, reason });
export const bulkUpdateStatus = (_, leadIds, status, reason) =>
  post("/leads/bulk-status", { leadIds, status, reason });
export const scheduleFollowUp = (_, id, data) =>
  post("/leads/" + key(id) + "/follow-ups", data);
export const completeFollowUp = (_, id, task, remarks = "") =>
  patch("/leads/" + key(id) + "/follow-ups/" + key(task) + "/complete", {
    remarks,
  });
export const createCampaign = (_, name, sourceType) =>
  post("/campaigns", { name, sourceType });
export const toggleCampaign = (_, id, active) =>
  patch("/campaigns/" + key(id), { active });
export const updateSettings = (_, data) => patch("/settings", data);
export async function createTelecaller(
  _,
  { id, name, email, phone, active, password },
) {
  if (!password) throw Error("An initial password is required.");
  const result = await post("/telecallers", {
    id,
    name,
    email,
    phone,
    active,
    password,
  });
  if (!result?.user?.id || result.user.role !== "telecaller")
    throw Error("Unexpected account response.");
  return result;
}
export const updateTelecaller = (_, id, data) =>
  patch("/telecallers/" + key(id), data);
export const setTelecallerActive = (_, id, active, reassignTo) =>
  patch("/telecallers/" + key(id) + "/status", { active, reassignTo });
export async function changePassword(_, id, password) {
  const result = await patch("/telecallers/" + key(id) + "/password", {
    password,
  });
  if (result?.ok !== true)
    throw Error("Password change could not be confirmed.");
  return result;
}
export const importRows = async (_, data) =>
  (await post("/imports/commit", data)).batch;
