import {
  blankLead,
  defaultLeadSources,
  log,
  statusPresets,
  statuses,
} from "./localModel.js";

const names = [
  "Aanya",
  "Rohan",
  "Aarav",
  "Kiara",
  "Vikram",
  "Ria",
  "Dev",
  "Ravi",
  "Maya",
  "Anika",
  "Kavya",
  "Arjun",
  "Isha",
  "Samir",
  "Aditya",
  "Leena",
  "Vivek",
  "Harsh",
  "Tara",
  "Aditi",
  "Aryan",
  "Mira",
  "Sahil",
  "Mihir",
  "Disha",
  "Jai",
  "Shreya",
  "Anil",
  "Varun",
  "Sara",
  "Ritu",
  "Kabir",
  "Kiran",
  "Nina",
  "Raahi",
  "Sanya",
  "Siddharth",
  "Arun",
  "Yuvraj",
  "Ruhi",
];

const surnames =
  "Mehta Shah Bose Roy Khanna Kumar Verma Sethi Kulkarni Sharma Jain Desai Sen Mishra Singh Reddy Rao Kapoor Gupta Bhat Nair Patel Arora Malhotra Agarwal Joshi Bansal Yadav Dutta Khan Shukla Ghosh Das Paul Chawla Dubey Saxena Gill Pandey Menon".split(
    " ",
  );

export function sample(i) {
  const name = names[i % 40] + " " + surnames[Math.floor(i / 40) % 40];
  const city = ["Mumbai", "Pune", "Bengaluru", "Delhi"][i % 4];
  return {
    name,
    phone: "90000" + String(i).padStart(5, "0"),
    alt: "80000" + String(i).padStart(5, "0"),
    email: name.toLowerCase().replace(" ", ".") + "@example.com",
    address: (i % 120) + 1 + " Sample Lane, " + city,
    source: [
      "Website Form",
      "Excel / CSV Import",
      "Partner Channel",
      "Referral",
    ][i % 4],
    extra: {
      City: city,
      Language: i % 3 ? "Hindi" : "English",
    },
  };
}

export function defaultSettings() {
  return {
    companyName: "Relay Financial CRM",
    defaultCountryCode: "+91",
    duplicateHandling: "skip",
    statuses: statusPresets.map((s) => ({ ...s })),
    leadSources: [...defaultLeadSources],
  };
}

export function seed() {
  const now = Date.now();
  const minute = 60000;
  const D = 1440 * minute;
  const db = {
    admin: {
      id: "ADM-001",
      name: "Aditya Kapoor",
      email: "admin@example.com",
      role: "admin",
      title: "Sales Operations Admin",
    },
    leads: [],
    campaigns: [],
    staff: [],
    imports: [],
    events: [],
    settings: defaultSettings(),
    version: 1,
  };

  db.staff = [
    "Priya Sharma",
    "Rahul Mehta",
    "Sneha Patel",
    "Arjun Verma",
    "Neha Singh",
    "Karan Shah",
    "Anjali Rao",
    "Vikram Nair",
  ].map((name, i) => ({
    id: "TC-10" + (i + 1),
    name,
    phone: "700000000" + i,
    email: name.split(" ")[0].toLowerCase() + "@example.com",
    active: i !== 7,
    role: "telecaller",
    createdAt: now - (65 - i) * D,
    lastLoginAt: i !== 7 ? now - (i + 1) * 35 * minute : now - 14 * D,
    passwordResetRequestedAt: null,
  }));

  db.campaigns = [
    "Personal Loans",
    "Home Finance",
    "Credit Cards",
    "Business Loans",
    "Insurance Renewal",
  ].map((name, i) => ({
    id: "C" + (i + 1),
    name,
    sourceType: [
      "Website Form",
      "Partner Channel",
      "Paid Campaign",
      "Referral",
      "Excel / CSV Import",
    ][i],
    created: now - (60 - i) * D,
    active: true,
  }));

  let rand = 93;
  const random = () => (rand = (rand * 16807) % 2147483647) / 2147483647;

  for (let b = 0; b < 20; b++) {
    const campaign = db.campaigns[b % 5];
    const file = campaign.name.replace(" ", "_") + "_" + (b + 1) + ".xlsx";
    const batchId = "IMP-" + (1001 + b);
    const created = now - (40 - b * 2) * D;
    const total = b === 19 ? 76 : 64;

    db.imports.unshift({
      id: batchId,
      batchName: campaign.name + " Batch " + (b + 1),
      sourceLabel: campaign.name,
      campaignId: campaign.id,
      file,
      time: created,
      user: db.admin.name,
      total,
      success: total,
      failed: 0,
      invalid: 0,
      duplicates: 0,
      excluded: 0,
      pdf: false,
      assignedMode: "round-robin",
    });

    for (let j = 0; j < total; j++) {
      const i = db.leads.length;
      const sampleRow = sample((i * 73) % 1600);
      const l = blankLead(i, sampleRow, campaign.id, file, created, {
        batchId,
        source: campaign.name,
      });
      db.leads.push(l);
      log(db, {
        type: "Lead imported",
        lead: l.id,
        time: created,
        detail: `${file} (${batchId})`,
      });

      if (random() < 0.106) continue;

      const p = db.staff[Math.floor(random() * 8)];
      l.owner = p.id;
      l.updated = created + minute;
      log(db, {
        type: "Lead assigned",
        employee: p.id,
        lead: l.id,
        time: created + minute,
        detail: p.name,
      });

      const r = random();
      const k =
        r < 0.226
          ? 0
          : r < 0.462
            ? 1
            : r < 0.656
              ? 2
              : r < 0.814
                ? 3
                : r < 0.918
                  ? 4
                  : 5;
      if (!k) continue;

      l.status = statuses[k];
      const elapsed = now - created - 2 * minute;
      const t =
        now -
        Math.round(
          2 +
            (p.active
              ? random() ** 3 * (elapsed / minute)
              : (1 + random() * (elapsed / D - 1)) * 1440),
        ) *
          minute;

      const meta = {
        user: p.name,
        actorRole: "telecaller",
        employee: p.id,
        lead: l.id,
        time: t,
      };
      l.last = t;
      l.updated = t;
      l.remarks = [
        "",
        "No answer on this attempt.",
        "Requested product details by email.",
        "Requested a callback after work.",
        "Application confirmed.",
        "Declined the offer.",
      ][k];

      if (k === 3 || (k === 2 && random() < 0.2)) {
        const at = now + Math.floor((random() - 0.22) * 4 * 1440) * minute;
        const fuTime = Math.max(at, t + minute);
        l.follow.push({
          id: "FU-" + l.id + "-1",
          at: fuTime,
          scheduled: t,
          remarks: l.remarks,
        });
        log(db, { ...meta, type: "Follow-up scheduled", detail: l.remarks });
      }

      if (k === 4) {
        l.follow.push({
          id: "FU-" + l.id + "-1",
          at: t - minute,
          scheduled: t - 2 * minute,
          done: t,
          by: p.id,
          remarks: l.remarks,
        });
        log(db, {
          ...meta,
          type: "Follow-up scheduled",
          time: t - 2 * minute,
          detail: "Confirm application",
        });
        log(db, { ...meta, type: "Follow-up completed", detail: l.remarks });
      }

      log(db, { ...meta, type: "Remarks submitted", detail: l.remarks });
      log(db, {
        ...meta,
        type: "Lead status updated",
        previous: statuses[0],
        status: l.status,
        detail: statuses[0] + " → " + l.status,
        outcome: k === 1 ? "No answer" : "Spoke to customer",
        response: [
          "",
          "No response",
          "Interested",
          "Call later",
          "Accepted",
          "Declined",
        ][k],
        remarks: l.remarks,
      });
    }
  }

  db.events.reverse().sort((a, b) => b.time - a.time);
  return db;
}
