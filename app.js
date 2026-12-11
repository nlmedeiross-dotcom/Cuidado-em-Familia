import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, RecaptchaVerifier, signInWithPhoneNumber, onAuthStateChanged, signOut, GoogleAuthProvider, signInWithRedirect,signInWithPopup, getRedirectResult } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc, collection, addDoc, query, orderBy, onSnapshot, runTransaction, serverTimestamp, updateDoc, setDoc, getDocs, where, deleteDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// Preencha com as credenciais do projeto Firebase criado para a família.

const firebaseConfig = {
  apiKey: "AIzaSyCpExVmVSQWWP-WV0xeyWoBeVhr_Zt3z-4",
  authDomain: "cuidado-em-familia.firebaseapp.com",
  projectId: "cuidado-em-familia",
  storageBucket: "cuidado-em-familia.firebasestorage.app",
  messagingSenderId: "222868929019",
  appId: "1:222868929019:web:988ee511911843678b735e"
};

let FAMILY_ORDER = ["Neias","Némerson","Nilton","Nélison","Izanete","Idelma","Ivandra","Ilizandra"];
let savedFamilyOrder = [...FAMILY_ORDER];
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
getRedirectResult(auth)
  .then(result => {
    console.log("RETORNO GOOGLE:", result?.user?.uid || "Sem retorno");
  })
  .catch(error => {
    console.error("ERRO NO RETORNO GOOGLE:", error.code, error.message);
  });
const googleProvider = new GoogleAuthProvider();const db = getFirestore(app);
let confirmation = null, currentMember = null, unsubscribeAppointments = null;
const $ = id => document.getElementById(id);
console.log("BOTÃO GOOGLE:", $("googleLoginBtn"));
console.log("TOAST:", $("toast"));
console.log("LOGOUT:", $("logoutBtn"));
console.log("NOVO AGENDAMENTO:", $("newAppointmentBtn"));
console.log("FECHAR DIÁLOGO:", $("closeDialog"));
const show = (id, yes=true) => $(id).classList.toggle("hidden", !yes);
const toast = msg => { $("toast").textContent=msg; $("toast").classList.add("show"); setTimeout(()=>$("toast").classList.remove("show"),2600); };

$("googleLoginBtn").onclick = async () => {
  try {
    console.log("INICIANDO LOGIN GOOGLE");
    const resultado = await signInWithPopup(auth, googleProvider);
console.log("USUÁRIO RETORNADO:", resultado.user.uid);
    console.log("GOOGLE AUTENTICOU:", auth.currentUser?.uid);
    console.log("REDIRECIONAMENTO CONCLUÍDO");
  } catch(e) {
    console.error(e);
    $("loginMessage").textContent = "Não foi possível entrar com Google. Tente novamente.";
  }
};
$("logoutBtn").onclick = () => signOut(auth);
$("newAppointmentBtn").onclick = () => $("appointmentDialog").showModal();
$("closeDialog").onclick = () => $("appointmentDialog").close();
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));
  document.querySelectorAll(".tabpage").forEach(x=>x.classList.add("hidden"));
  $("tab-"+b.dataset.tab).classList.remove("hidden");
});

let calendarDate = new Date();
let currentAppointments = [];

function renderCalendar(items = currentAppointments) {
  const grid = $("calendarGrid");
  const title = $("calendarMonth");

  if (!grid || !title) return;

  const now = calendarDate;
  const today = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  title.textContent = now.toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric"
  });

  grid.innerHTML = "";

  ["D","S","T","Q","Q","S","S"].forEach(day => {
    const el = document.createElement("div");
    el.className = "calendar-weekday";
    el.textContent = day;
    grid.appendChild(el);
  });

  const first = new Date(year, month, 1).getDay();
  const total = new Date(year, month + 1, 0).getDate();

  for (let i = 0; i < first; i++) {
    grid.appendChild(document.createElement("div"));
  }

  for (let day = 1; day <= total; day++) {
    const el = document.createElement("div");
    el.className = "calendar-day";
    el.textContent = day;

    const hasAppointment = items.some(a => {
      if (!a.date?.toDate) return false;
      const date = a.date.toDate();
      return date.getFullYear() === year &&
        date.getMonth() === month &&
        date.getDate() === day;
    });

    if (hasAppointment) el.classList.add("has-appointment");

    if (
      day === today.getDate() &&
      month === today.getMonth() &&
      year === today.getFullYear()
    ) {
      el.classList.add("today");
    }

    grid.appendChild(el);
  }
}

$("prevMonth").onclick = () => {
  calendarDate.setMonth(calendarDate.getMonth() - 1);
  renderCalendar();
};

$("nextMonth").onclick = () => {
  calendarDate.setMonth(calendarDate.getMonth() + 1);
  renderCalendar();
};

function renderRotation() {
  const list = $("rotationList");
  const controls = $("rotationAdminControls");

  if (list) {
    list.innerHTML = "";
    FAMILY_ORDER.forEach(n => {
      const li = document.createElement("li");
      li.textContent = n;
      list.append(li);
    });
  }

  if (!controls) return;
  controls.innerHTML = "";
console.log("TESTE RODÍZIO:", {
  controlsEncontrado: !!controls,
  usuario: currentMember,
  quantidadeParticipantes: FAMILY_ORDER.length
});
  if (!currentMember || currentMember.role !== "admin") return;

  FAMILY_ORDER.forEach((name, index) => {
    const row = document.createElement("div");
    row.className = "item";

    const label = document.createElement("strong");
    label.textContent = (index + 1) + ". " + name;

    const up = document.createElement("button");
    up.type = "button";
    up.textContent = "↑";
    up.disabled = index === 0;
    up.onclick = () => {
      [FAMILY_ORDER[index - 1], FAMILY_ORDER[index]] =
        [FAMILY_ORDER[index], FAMILY_ORDER[index - 1]];
      renderRotation();
    };

    const down = document.createElement("button");
    down.type = "button";
    down.textContent = "↓";
    down.disabled = index === FAMILY_ORDER.length - 1;
    down.onclick = () => {
      [FAMILY_ORDER[index], FAMILY_ORDER[index + 1]] =
        [FAMILY_ORDER[index + 1], FAMILY_ORDER[index]];
      renderRotation();
    };

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Excluir";
    remove.onclick = () => {
      if (!confirm(
  "Deseja retirar " + name + " do rodízio?\n\n" +
  "Essa pessoa não receberá novos compromissos pela sequência.\n" +
  "Os compromissos históricos permanecerão registrados.\n\n" +
  "Confirma a exclusão?"
)) return;

      if (FAMILY_ORDER.length <= 1) {
        alert("É necessário manter pelo menos um participante.");
        return;
      }

      FAMILY_ORDER.splice(index, 1);
      renderRotation();
    };

    row.append(label, up, down, remove);
    controls.append(row);
  });

  const save = document.createElement("button");
  save.type = "button";
  save.textContent = "Salvar nova ordem";

  save.onclick = async () => {
    try {
      await runTransaction(db, async tx => {
        const stateRef = doc(db, "settings", "rotation");
        const snap = await tx.get(stateRef);
        const data = snap.exists() ? snap.data() : {};

        const oldOrder = Array.isArray(data.familyOrder)
          ? data.familyOrder
          : savedFamilyOrder;

        const oldIndex = Number(data.nextIndex || 0);
        const oldNext = oldOrder.length
          ? oldOrder[oldIndex % oldOrder.length]
          : null;

        let nextName = FAMILY_ORDER.includes(oldNext) ? oldNext : null;

        if (!nextName && oldOrder.length) {
          for (let i = 1; i <= oldOrder.length; i++) {
            const candidate = oldOrder[(oldIndex + i) % oldOrder.length];
            if (FAMILY_ORDER.includes(candidate)) {
              nextName = candidate;
              break;
            }
          }
        }

        if (!nextName) nextName = FAMILY_ORDER[0];

        let nextIndex = FAMILY_ORDER.indexOf(nextName);

        const oldReturned = Array.isArray(data.returnedTurns)
          ? data.returnedTurns
          : [];

        let redistributionIndex = nextIndex;

const returnedTurns = oldReturned.map(name => {
  if (FAMILY_ORDER.includes(name)) return name;

  const replacement = FAMILY_ORDER[redistributionIndex];

  redistributionIndex =
    (redistributionIndex + 1) % FAMILY_ORDER.length;

  return replacement;
});
       
        

      tx.set(stateRef,{
  familyOrder,
  nextIndex,
  lastAssigned:assignee,
  returnedTurns,
  updatedAt:serverTimestamp()
});
      });
      savedFamilyOrder = [...FAMILY_ORDER];
      toast("Nova ordem do rodízio salva!");
      renderRotation();

    } catch (e) {
      console.error("ERRO AO SALVAR RODÍZIO:", e);
      alert("Não foi possível salvar. Verifique as permissões.");
    }
  };

  controls.append(save);
}

function renderFamily() {
  $("familyList").innerHTML = "";
  FAMILY_ORDER.forEach(n => {
    const d = document.createElement("div");
    d.className = "item";
   d.innerHTML = `<strong>${n}</strong><span class="tag">Participante</span>`;
    $("familyList").append(d);
  });
}


async function loadRegisteredMembers() {
  const list = $("registeredMembersList");
  if (!list) return;

  list.innerHTML = "Carregando participantes...";

  try {
    let snap = await getDocs(collection(db, "participantSlots"));
    const existingSlots = new Map();

    snap.forEach(item => {
      existingSlots.set(item.data().name, item);
    });

    for (const name of FAMILY_ORDER) {
      const existingSlot = existingSlots.get(name);

      if (!existingSlot) {
        await addDoc(collection(db, "participantSlots"), {
          name,
          active: true,
          claimedBy: name === currentMember.name
            ? currentMember.uid
            : null,
          createdAt: serverTimestamp()
        });
      } else if (name === currentMember.name) {
        const slotData = existingSlot.data();

        if (!slotData.claimedBy) {
          await updateDoc(existingSlot.ref, {
            claimedBy: currentMember.uid
          });
        }
      }
    }

    snap = await getDocs(collection(db, "participantSlots"));
    list.innerHTML = "";

    snap.forEach(item => {
      const data = item.data();
      const row = document.createElement("div");
      row.className = "item";

      const info = document.createElement("span");
      info.textContent = data.name +
        (data.active ? " — Ativo" : " — Desativado");

      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.textContent = data.active ? "Desativar" : "Reativar";

      if (data.name === currentMember.name) {
        toggle.disabled = true;
      }

      toggle.onclick = async () => {
        const ativar = data.active !== true;

        if (!confirm(
          (ativar ? "Reativar " : "Desativar ") +
          data.name + "?"
        )) return;

        try {
          let updatedOrder = [];

          await runTransaction(db, async tx => {
            const stateRef = doc(db, "settings", "rotation");
            const slotRef = doc(db, "participantSlots", item.id);

            const stateSnap = await tx.get(stateRef);
            const slotSnap = await tx.get(slotRef);

            if (!stateSnap.exists() || !slotSnap.exists()) {
              throw new Error("Cadastro ou rodízio não encontrado.");
            }

            const slot = slotSnap.data();
            const state = stateSnap.data();
            const memberId = slot.claimedBy;

            let memberSnap = null;
            let memberRef = null;

            if (memberId) {
              memberRef = doc(db, "members", memberId);
              memberSnap = await tx.get(memberRef);

              if (memberSnap.exists() &&
                  memberSnap.data().role !== "member") {
                throw new Error("Não é possível alterar uma conta administradora.");
              }
            }

            const order = [...state.familyOrder];
            const returned = [...(state.returnedTurns || [])];

            if (ativar) {
              if (!order.includes(slot.name)) {
                order.push(slot.name);
              }
            } else {
              if (order.length <= 1) {
                throw new Error("É necessário manter pelo menos um participante.");
              }

              const removedIndex = order.indexOf(slot.name);

              if (removedIndex !== -1) {
                const nextIndex = state.nextIndex;
                order.splice(removedIndex, 1);

                if (removedIndex < nextIndex) {
                  state.nextIndex--;
                } else if (removedIndex === nextIndex) {
                  state.nextIndex = removedIndex;
                }

                if (state.nextIndex >= order.length) {
                  state.nextIndex = 0;
                }
              }

              const filtered = returned.filter(
                name => name !== slot.name
              );

              tx.update(stateRef, {
                familyOrder: order,
                nextIndex: state.nextIndex,
                returnedTurns: filtered,
                updatedAt: serverTimestamp()
              });
            }

            if (ativar) {
              tx.update(stateRef, {
                familyOrder: order,
                nextIndex: Math.min(
                  state.nextIndex,
                  order.length - 1
                ),
                updatedAt: serverTimestamp()
              });
            }

            tx.update(slotRef, { active: ativar });

            if (memberSnap && memberSnap.exists()) {
              tx.update(memberRef, { active: ativar });
            }

            updatedOrder = order;
          });

          FAMILY_ORDER = [...updatedOrder];
          savedFamilyOrder = [...updatedOrder];

          renderRotation();
          renderFamily();
          await loadRegisteredMembers();

          alert(ativar
            ? "Participante reativado!"
            : "Participante desativado!");

        } catch (error) {
          console.error("ERRO AO ALTERAR PARTICIPANTE:", error);
          alert("Não foi possível alterar: " + error.message);
        }
      };

      row.append(info, toggle);
      list.append(row);
    });

  } catch (error) {
    console.error("ERRO AO CARREGAR PARTICIPANTES:", error);
    list.textContent = "Não foi possível carregar os participantes.";
  }
}
async function loadAccessRequests() {
  const list = $("accessRequestsList");
  if (!list) return;

  list.innerHTML = "Carregando solicitações...";

  try {
    const requestsQuery = query(
      collection(db, "accessRequests"),
      where("status", "==", "pending")
    );

    const snap = await getDocs(requestsQuery);
    list.innerHTML = "";

    if (snap.empty) {
      list.textContent = "Nenhuma solicitação pendente.";
      return;
    }

    snap.forEach(item => {
      const request = item.data();

      const row = document.createElement("div");
      row.className = "item";

      const info = document.createElement("p");
      info.textContent =
        request.name + " — " + (request.email || "Sem e-mail");

      const approve = document.createElement("button");
      approve.type = "button";
      approve.textContent = "Aprovar";

      approve.onclick = async () => {
        if (!confirm("Aprovar o acesso de " + request.name + "?")) return;

        try {
          await runTransaction(db, async tx => {
            const requestRef = doc(db, "accessRequests", item.id);
            const slotRef = doc(db, "participantSlots", request.slotId);
            const memberRef = doc(db, "members", request.uid);
const memberSnap = await tx.get(memberRef);

if (memberSnap.exists()) {
  throw new Error("Esta conta Google já possui cadastro.");
}
            const requestSnap = await tx.get(requestRef);
            const slotSnap = await tx.get(slotRef);

            if (!requestSnap.exists() || !slotSnap.exists()) {
              throw new Error("Solicitação ou participante não encontrado.");
            }

            const slot = slotSnap.data();
            const currentRequest = requestSnap.data();

            if (currentRequest.status !== "pending" ||
                slot.active !== true ||
                slot.claimedBy) {
              throw new Error("Esta solicitação não está mais disponível.");
            }

            tx.set(memberRef, {
              name: slot.name,
              active: true,
              role: "member",
              email: currentRequest.email || ""
            }, { merge: true });

            tx.update(slotRef, {
              claimedBy: request.uid
            });

            tx.update(requestRef, {
              status: "approved",
              reviewedAt: serverTimestamp()
            });
          });

          alert("Acesso aprovado!");
          await loadAccessRequests();

        } catch (error) {
          console.error("ERRO AO APROVAR:", error);
          alert("Não foi possível aprovar. Verifique as permissões.");
        }
      };

      const reject = document.createElement("button");
      reject.type = "button";
      reject.textContent = "Rejeitar";

      reject.onclick = async () => {
        if (!confirm("Rejeitar a solicitação de " + request.name + "?")) return;

        try {
          await updateDoc(doc(db, "accessRequests", item.id), {
            status: "rejected",
            reviewedAt: serverTimestamp()
          });

          await loadAccessRequests();

        } catch (error) {
          console.error("ERRO AO REJEITAR:", error);
          alert("Não foi possível rejeitar. Verifique as permissões.");
        }
      };

      row.append(info, approve, reject);
      list.append(row);
    });

  } catch (error) {
    console.error("ERRO AO CARREGAR SOLICITAÇÕES:", error);
    list.textContent = "Não foi possível carregar as solicitações.";
  }
}

$("addMemberBtn").onclick = async () => {
  const name = $("newMemberName").value.trim();

  if (!name) {
    alert("Digite o nome do participante.");
    return;
  }

  try {
    const existing = await getDocs(
      query(
        collection(db, "participantSlots"),
        where("name", "==", name)
      )
    );

    if (!existing.empty || FAMILY_ORDER.includes(name)) {
      alert("Esse participante já está cadastrado.");
      return;
    }

    const slotRef = doc(collection(db, "participantSlots"));
    const stateRef = doc(db, "settings", "rotation");

    await runTransaction(db, async tx => {
      const stateSnap = await tx.get(stateRef);
      const data = stateSnap.exists() ? stateSnap.data() : {};

      const order = Array.isArray(data.familyOrder)
        ? [...data.familyOrder]
        : [...FAMILY_ORDER];

      if (order.includes(name)) {
        throw new Error("Esse participante já está no rodízio.");
      }

      order.push(name);

      tx.set(slotRef, {
        name,
        active: true,
        claimedBy: null,
        createdAt: serverTimestamp()
      });

      tx.set(stateRef, {
        familyOrder: order,
        nextIndex: Number(data.nextIndex || 0),
        lastAssigned: data.lastAssigned || null,
        returnedTurns: Array.isArray(data.returnedTurns)
          ? data.returnedTurns
          : [],
        updatedAt: serverTimestamp()
      }, { merge: true });
    });

    FAMILY_ORDER = [...FAMILY_ORDER, name];
    savedFamilyOrder = [...FAMILY_ORDER];

    $("newMemberName").value = "";
    renderRotation();
    await loadRegisteredMembers();

    alert("Participante cadastrado e adicionado ao final do rodízio!");

  } catch (error) {
    console.error("ERRO AO CADASTRAR:", error);
    alert("Não foi possível cadastrar. Verifique as permissões.");
  }
};
function listenAppointments() {
  if (unsubscribeAppointments) unsubscribeAppointments();

  const q = query(
    collection(db, "appointments"),
    orderBy("date", "asc")
  );

  unsubscribeAppointments = onSnapshot(q, snap => {
const upcoming = [];
const history = [];
const archived = [];

snap.forEach(d => {
  const a = {id: d.id, ...d.data()};

  if (a.archived === true) {
    archived.push(a);
  } else if (a.date?.toDate && a.date.toDate() < new Date()) {
    history.push(a);
  } else {
    upcoming.push(a);
  }
});

renderAppointmentList("appointments", upcoming);
renderAppointmentList("historyList", history.reverse());
renderAppointmentList("filesList", archived.reverse());

currentAppointments = [...upcoming, ...history];
renderCalendar(currentAppointments);
  }, e => {
    console.error("ERRO NA AGENDA:", e);
    toast("Não foi possível sincronizar a agenda.");
  });

  const noticesQuery = query(
    collection(db, "auditLog"),
    orderBy("at", "desc")
  );

  onSnapshot(noticesQuery, snap => {
    const list = $("notifications-list");
    if (!list) return;
if (currentMember?.role === "admin" && !$("clearNoticesBtn")) {
      const clearButton = document.createElement("button");
      clearButton.id = "clearNoticesBtn";
      clearButton.type = "button";
      clearButton.textContent = "Limpar avisos";

      clearButton.onclick = async () => {
        try {
          const q = query(
            collection(db, "auditLog"),
            where("action", "==", "attendance_confirmed")
          );

          const oldNotices = await getDocs(q);

          await Promise.all(
            oldNotices.docs.map(item => deleteDoc(item.ref))
          );

          toast("Avisos limpos!");
        } catch (error) {
          console.error("ERRO AO LIMPAR AVISOS:", error);
          toast("Não foi possível limpar os avisos.");
        }
      };

      list.parentElement.insertBefore(clearButton, list);
    }
    list.innerHTML = "";
    const notices = [];

    snap.forEach(item => {
      const n = item.data();
      if (n.action === "attendance_confirmed") notices.push(n);
    });

    if (!notices.length) {
      list.textContent = "Nenhuma confirmação registrada ainda.";
      return;
    }

    notices.slice(0, 20).forEach(n => {
      const p = document.createElement("p");
      const when = n.at?.toDate
        ? n.at.toDate().toLocaleString("pt-BR")
        : "";

      p.textContent = (n.byName || n.assignee) +
        " confirmou presença. Responsável: " +
        n.assignee + ". " + when;

      list.append(p);
    });
  }, e => {
    console.error("ERRO NOS AVISOS:", e);
    const list = $("notifications-list");
    if (list) list.textContent = "Não foi possível carregar os avisos.";
  });
}



let unsubscribeReports = null;

function listenReports() {
  if (unsubscribeReports) unsubscribeReports();

  const reportsQuery = query(
    collection(db, "reports"),
    orderBy("date", "desc")
  );

  unsubscribeReports = onSnapshot(reportsQuery, snap => {
    const list = $("reportsList");
    if (!list) return;

    list.innerHTML = "";

    if (snap.empty) {
      list.textContent = "Nenhum relato registrado ainda.";
      return;
    }

    snap.forEach(item => {
      const report = item.data();

      const card = document.createElement("div");
      card.className = "item";

      const heading = document.createElement("h3");
      heading.textContent = report.date
        ? new Date(report.date + "T12:00:00").toLocaleDateString("pt-BR")
        : "Data não informada";

      const description = document.createElement("p");
      description.textContent = report.text || "";

      const author = document.createElement("small");
      author.textContent = "Registrado por: " + (report.createdBy || "Familiar");

      card.append(heading, description, author);
      list.append(card);
    });
  }, error => {
    console.error("ERRO NOS RELATOS:", error);
    toast("Não foi possível carregar os relatos.");
  });
}
$("saveReportBtn").onclick = async () => {
  const date = $("reportDate").value;
  const reportText = $("reportText").value.trim();

  if (!date || !reportText) {
    toast("Informe a data e escreva o relato.");
    return;
  }

  try {
    await addDoc(collection(db, "reports"), {
      date: date,
      text: reportText,
      createdBy: currentMember.name,
      createdAt: serverTimestamp()
    });

    $("reportText").value = "";
    toast("Relato salvo para toda a família.");
  } catch (error) {
    console.error("ERRO AO SALVAR RELATO:", error);
    toast("Não foi possível salvar o relato.");
  }
};
let pendingAccessUser = null;
$("requestAccessBtn").onclick = async () => {
  const user = pendingAccessUser;
  const slotId = $("participantNameSelect").value;

  if (!user) {
    alert("Entre primeiro com sua conta Google.");
    return;
  }

  if (!slotId) {
    alert("Selecione seu nome.");
    return;
  }

  try {
    const requestRef = doc(db, "accessRequests", user.uid);
    const existing = await getDoc(requestRef);

    if (existing.exists() &&
        existing.data().status === "pending") {
      $("accessRequestMessage").textContent =
        "Sua solicitação já está aguardando aprovação.";
      return;
    }

    const slotSnap = await getDoc(
      doc(db, "participantSlots", slotId)
    );

    if (!slotSnap.exists() ||
        slotSnap.data().active !== true ||
        slotSnap.data().claimedBy) {
      alert("Este participante não está disponível.");
      return;
    }

    await setDoc(requestRef, {
      uid: user.uid,
      slotId,
      name: slotSnap.data().name,
      email: user.email || "",
      status: "pending",
      requestedAt: serverTimestamp()
    });

    $("accessRequestMessage").textContent =
      "Solicitação enviada! Aguarde a aprovação do administrador.";

    $("requestAccessBtn").disabled = true;

  } catch (error) {
    console.error("ERRO AO SOLICITAR ACESSO:", error);
    alert("Não foi possível enviar. As permissões do Firebase ainda precisam ser atualizadas.");
  }
};
console.log("CHEGOU AO OBSERVADOR DE LOGIN");

onAuthStateChanged(auth, async user => {
  console.log("ESTADO DA AUTENTICAÇÃO:", user?.uid || "SEM USUÁRIO");

  if (!user) {
    show("loginView");
    show("appView", false);
    show("logoutBtn", false);

    if (unsubscribeAppointments) unsubscribeAppointments();
    if (unsubscribeReports) unsubscribeReports();
    return;
  }

  try {
    const memberSnap = await getDoc(doc(db, "members", user.uid));

    console.log(
      "UID:", user.uid,
      "Cadastro encontrado:", memberSnap.exists(),
      "Dados:", memberSnap.data()
    );

    if (!memberSnap.exists() || memberSnap.data().active !== true) {
  pendingAccessUser = user;

  show("appView", false);
  show("loginView");
  show("logoutBtn", false);
  show("accessRequestArea");
$("requestAccessBtn").disabled = false;
  $("loginMessage").textContent =
    "Sua conta Google ainda não tem acesso aprovado.";

  $("accessRequestMessage").textContent = "";

  const select = $("participantNameSelect");
  select.innerHTML =
    '<option value="">Carregando participantes...</option>';

  try {
    const slotsSnap = await getDocs(
      collection(db, "participantSlots")
    );

    select.innerHTML =
      '<option value="">Selecione seu nome</option>';

    slotsSnap.forEach(item => {
      const slot = item.data();

      if (slot.active === true && !slot.claimedBy) {
        const option = document.createElement("option");
        option.value = item.id;
        option.textContent = slot.name;
        select.append(option);
      }
    });
  } catch (error) {
    console.error("ERRO AO CARREGAR NOMES:", error);
    $("accessRequestMessage").textContent =
      "Não foi possível carregar os participantes.";
  }

  return;
}

    currentMember = {uid: user.uid, ...memberSnap.data()};
    show("accessRequestArea", false);
const rotationSnap = await getDoc(doc(db, "settings", "rotation"));

if (rotationSnap.exists()) {
  const savedOrder = rotationSnap.data().familyOrder;

  if (Array.isArray(savedOrder) && savedOrder.length > 0) {
    FAMILY_ORDER = savedOrder;
  }
}
    show("loginView", false);
    show("appView");
    show("logoutBtn");

    $("welcomeName").textContent = currentMember.name;
    $("roleDescription").textContent =
      currentMember.role === "admin"
        ? "Você é o administrador principal."
        : "Você pode acompanhar a agenda e registrar compromissos.";

    show("adminArea", currentMember.role === "admin");
if (currentMember.role === "admin") {
  await loadRegisteredMembers();
  await loadAccessRequests();
}
    renderRotation();
    listenAppointments();
    renderFamily();
listenReports();
  } catch(e) {
    console.error("ERRO AO CARREGAR PERFIL:", e);
    toast("Erro ao carregar perfil: " + e.message);
  }
});

renderCalendar(currentAppointments);
function renderAppointmentList(target,items){
  const el=$(target);el.innerHTML="";
  if(!items.length){el.innerHTML='<p class="muted">Nenhum registro por enquanto.</p>';return;}
  items.forEach(a=>{
    const d=document.createElement("article");d.className="item";
    const when=a.date?.toDate?a.date.toDate().toLocaleString("pt-BR"):"Data a definir";
    const left=document.createElement("div");
    const h=document.createElement("h3");h.textContent=`${a.kind} — ${a.parent}`;
    const p=document.createElement("p");p.textContent=`${when} · Responsável: ${a.assignee||"A definir"}`;
    const p2=document.createElement("p");p2.textContent=[a.professional,a.notes].filter(Boolean).join(" · ");
    left.append(h,p,p2);const tag=document.createElement("span");tag.className="tag";tag.textContent = a.archived ? "Arquivado" : (a.status || "Agendado");d.append(left,tag);
if(currentMember && a.assignee===currentMember.name && !a.attendanceConfirmed){
  const confirmBtn=document.createElement("button");
  confirmBtn.textContent="Confirmar presença";
  confirmBtn.type="button";

  confirmBtn.onclick=async()=>{
    if(!confirm("Confirma que acompanhará esta consulta?")) return;

    try{
     await runTransaction(db,async tx=>{
  const appointmentRef=doc(db,"appointments",a.id);
  const logRef=doc(collection(db,"auditLog"));

  tx.update(appointmentRef,{
    attendanceConfirmed:true,
    attendanceConfirmedBy:currentMember.uid,
    attendanceConfirmedAt:serverTimestamp()
  });

  tx.set(logRef,{
    action:"attendance_confirmed",
    appointmentId:a.id,
    assignee:currentMember.name,
    by:currentMember.uid,
    byName:currentMember.name,
    at:serverTimestamp()
  });
});

alert("Presença confirmada! Aviso registrado para toda a família."); 
    }catch(e){
      alert("Não foi possível confirmar. Verifique as permissões.");
    }
  };

  d.append(confirmBtn);
}
if(currentMember && currentMember.role==="admin" && a.status==="Agendado"){
  const cancelBtn=document.createElement("button");
  cancelBtn.textContent="Cancelar";
  cancelBtn.type="button";

  cancelBtn.onclick=async()=>{
    if(!confirm("Deseja cancelar este agendamento? A vez do responsável retornará ao rodízio.")) return;

    try{
      await runTransaction(db,async tx=>{
        const appointmentRef=doc(db,"appointments",a.id);
        const stateRef=doc(db,"settings","rotation");

        const appointmentSnap=await tx.get(appointmentRef);
        const stateSnap=await tx.get(stateRef);

        if(!appointmentSnap.exists()) throw new Error("Agendamento não encontrado.");

        const appointmentData=appointmentSnap.data();

        if(appointmentData.status!=="Agendado"){
          throw new Error("Este agendamento não pode mais ser cancelado.");
        }

        const stateData=stateSnap.exists()?stateSnap.data():{};
        const returnedTurns=Array.isArray(stateData.returnedTurns)
          ? [...stateData.returnedTurns]
          : [];

        returnedTurns.push(appointmentData.assignee);

        tx.update(appointmentRef,{
          status:"Cancelado",
          canceledAt:serverTimestamp(),
          canceledBy:currentMember.uid
        });

        tx.set(stateRef,{
          nextIndex:Number(stateData.nextIndex||0),
          lastAssigned:stateData.lastAssigned||appointmentData.assignee,
          returnedTurns,
          updatedAt:serverTimestamp()
        },{merge:true});

        const logRef=doc(collection(db,"auditLog"));
        tx.set(logRef,{
          action:"appointment_canceled",
          appointmentId:a.id,
          assignee:appointmentData.assignee,
          by:currentMember.uid,
          at:serverTimestamp()
        });
      });

      alert("Agendamento cancelado. A vez do responsável retornou ao rodízio.");
    }catch(e){
      console.error(e);
      alert("Não foi possível cancelar. Verifique as permissões.");
    }
  };

  d.append(cancelBtn);
}if(currentMember && currentMember.role==="admin"){
  const btn=document.createElement("button");
  btn.textContent="Excluir";
  btn.type="button";
  btn.onclick=async()=>{
    if(!confirm("Deseja excluir este agendamento? O rodízio não será alterado.")) return;
    try{
      await runTransaction(db,async tx=>{
        const logRef=doc(collection(db,"auditLog"));
        tx.set(logRef,{
          action:"appointment_deleted",
          appointmentId:a.id,
          assignee:a.assignee||"",
          by:currentMember.uid,
          at:serverTimestamp()
        });
        tx.delete(doc(db,"appointments",a.id));
      });
      alert("Agendamento excluído.");
    }catch(e){
      alert("Não foi possível excluir. Verifique as permissões.");
    }
  };
  d.append(btn);
}
if (
  currentMember?.role === "admin" &&
  a.date?.toDate &&
  a.date.toDate() < new Date() &&
  !a.archived
) {
  const archiveBtn = document.createElement("button");
  archiveBtn.textContent = "Arquivar";
  archiveBtn.type = "button";

  archiveBtn.onclick = async () => {
    try {
      await updateDoc(doc(db, "appointments", a.id), {
        archived: true,
        archivedAt: serverTimestamp(),
        archivedBy: currentMember.uid
      });

      toast("Compromisso arquivado!");
    } catch (error) {
      console.error("ERRO AO ARQUIVAR:", error);
      toast("Não foi possível arquivar.");
    }
  };

  d.append(archiveBtn);
}
el.append(d);
  });
}

$("appointmentForm").onsubmit=async ev=>{
  ev.preventDefault();
  try{
    const dateValue=$("date").value;
    if(!dateValue) throw new Error("Informe a data e o horário.");
    const date=new Date(dateValue);
    // A transação garante que dois cadastros simultâneos não recebam a mesma posição.
    await runTransaction(db,async tx=>{
     const stateRef=doc(db,"settings","rotation");
const stateSnap=await tx.get(stateRef);

const rotationData=stateSnap.exists()?stateSnap.data():{};

const familyOrder=Array.isArray(rotationData.familyOrder)
  ? rotationData.familyOrder
  : FAMILY_ORDER;

if(!familyOrder.length) {
  throw new Error("Não há participantes ativos no rodízio.");
}

const index=Number(rotationData.nextIndex||0);
const returnedTurns=Array.isArray(rotationData.returnedTurns)
  ? [...rotationData.returnedTurns]
  : [];

const usingReturnedTurn=returnedTurns.length>0;

const assignee=usingReturnedTurn
  ? returnedTurns.shift()
  : familyOrder[index%familyOrder.length];

const nextIndex=usingReturnedTurn
  ? index
  : (index+1)%familyOrder.length;

const appointmentRef=doc(collection(db,"appointments"));

tx.set(appointmentRef,{
  parent:$("parent").value,
  kind:$("kind").value,
  date,
  professional:$("professional").value.trim(),
  notes:$("notes").value.trim(),
  assignee,
  createdBy:currentMember.uid,
  createdByName:currentMember.name,
  status:"Agendado",
  createdAt:serverTimestamp(),
  rotationIndex:usingReturnedTurn?null:index
});

tx.set(stateRef,{
  familyOrder,
  nextIndex,
  lastAssigned:assignee,
  returnedTurns,
  updatedAt:serverTimestamp()
});
      const logRef=doc(collection(db,"auditLog"));
      tx.set(logRef,{action:"appointment_created",assignee,appointmentId:appointmentRef.id,by:currentMember.uid,at:serverTimestamp()});
    });
    $("appointmentDialog").close();$("appointmentForm").reset();toast("Compromisso cadastrado e responsável atribuído.");
  }catch(e){$("formMessage").textContent=e.message||"Erro ao salvar compromisso.";}
};

if("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
