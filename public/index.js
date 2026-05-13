const socket = io();

const appShell = document.querySelector(".js-app-shell");
const userName = document.querySelector(".js-name");
const roomId = document.querySelector(".js-room-code");
const openJoinPanelButton = document.querySelector(".js-open-join-panel");
const joinPanel = document.querySelector(".js-join-panel");
const cancelJoinButton = document.querySelector(".js-cancel-join");
const joinButton = document.querySelector(".js-join-room");
const leaveButton = document.querySelector(".js-leave-room");
const messageInput = document.querySelector(".js-message-input");
const sendButton = document.querySelector(".js-send");
const chatForm = document.querySelector(".js-chat-form");
const chatMessages = document.querySelector(".js-chat-messages");
const videoPlayer = document.querySelector(".js-videoplayer");
const roomStatus = document.querySelector(".js-room-status");
const memberList = document.querySelector(".js-member-list");
const memberCount = document.querySelector(".js-member-count");
const membersToggle = document.querySelector(".js-members-toggle");
const membersMenu = document.querySelector(".js-members-menu");
const activeRoom = document.querySelector(".js-active-room");

let serverSynced = false;
let currentUserName = "";
let currentRoomCode = "";
let statusTimerId = null;

socket.on("connect", () => {
  console.log("Connected to server:", socket.id);
});

function openJoinPanel() {
  joinPanel.classList.remove("is-hidden");
  document.body.classList.add("join-panel-open");

  requestAnimationFrame(() => {
    joinPanel.scrollIntoView({ behavior: "smooth", block: "center" });
    userName.focus({ preventScroll: true });
  });
}

function closeJoinPanel() {
  joinPanel.classList.add("is-hidden");
  document.body.classList.remove("join-panel-open");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

openJoinPanelButton.addEventListener("click", () => {
  openJoinPanel();
});

cancelJoinButton.addEventListener("click", () => {
  closeJoinPanel();
});

joinPanel.addEventListener("submit", (event) => {
  event.preventDefault();
  joinRoom();
});

joinButton.addEventListener("click", (event) => {
  event.preventDefault();
  joinRoom();
});

function joinRoom() {
  const name = userName.value.trim();
  const roomCode = roomId.value.trim();

  if (!name || !roomCode) {
    showStatus("Please enter both name and room code");
    return;
  }

  currentUserName = name;
  currentRoomCode = roomCode;

  socket.emit("join-room", {
    name,
    roomCode,
  });
}

leaveButton.addEventListener("click", () => {
  socket.emit("leave-room");
});

chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage();
});

sendButton.addEventListener("click", (event) => {
  event.preventDefault();
  sendMessage();
});

function sendMessage() {
  const message = messageInput.value.trim();

  if (!message) {
    return;
  }

  socket.emit("chat-message", {
    message,
  });

  messageInput.value = "";
  messageInput.focus();
}

socket.on("chat-message", ({ name, message }) => {
  const containerDiv = document.createElement("div");
  containerDiv.classList.add("chat");

  if (name === currentUserName) {
    containerDiv.classList.add("me");
  }

  const nameDiv = document.createElement("div");
  nameDiv.classList.add("name");
  nameDiv.textContent = name === currentUserName ? "You" : name;

  const messageDiv = document.createElement("div");
  messageDiv.classList.add("message");
  messageDiv.textContent = message;

  containerDiv.appendChild(nameDiv);
  containerDiv.appendChild(messageDiv);
  chatMessages.appendChild(containerDiv);

  chatMessages.scrollTop = chatMessages.scrollHeight;
});

videoPlayer.addEventListener("play", () => {
  if (serverSynced) {
    return;
  }

  socket.emit("video-play", {
    currentTime: videoPlayer.currentTime,
  });
});

videoPlayer.addEventListener("pause", () => {
  if (serverSynced) {
    return;
  }

  socket.emit("video-pause", {
    currentTime: videoPlayer.currentTime,
  });
});

videoPlayer.addEventListener("seeked", () => {
  if (serverSynced) {
    return;
  }

  socket.emit("video-seeked", {
    currentTime: videoPlayer.currentTime,
  });
});

function stopServerSyncSoon() {
  setTimeout(() => {
    serverSynced = false;
  }, 200);
}

socket.on("video-play", ({ currentTime }) => {
  serverSynced = true;
  videoPlayer.currentTime = currentTime;
  videoPlayer.play().catch((error) => {
    console.log("Play failed: ", error);
  });
  stopServerSyncSoon();
});

socket.on("video-pause", ({ currentTime }) => {
  serverSynced = true;
  videoPlayer.currentTime = currentTime;
  videoPlayer.pause();
  stopServerSyncSoon();
});

socket.on("video-seeked", ({ currentTime }) => {
  serverSynced = true;
  videoPlayer.currentTime = currentTime;
  stopServerSyncSoon();
});

function showStatus(message) {
  roomStatus.textContent = message;
  roomStatus.style.display = "block";

  clearTimeout(statusTimerId);
  statusTimerId = setTimeout(() => {
    roomStatus.style.display = "none";
  }, 2500);
}

function setJoinedUI(isJoined) {
  appShell.classList.toggle("is-joined", isJoined);

  if (!isJoined) {
    joinPanel.classList.add("is-hidden");
    document.body.classList.remove("join-panel-open");
    window.scrollTo({ top: 0, behavior: "smooth" });
    currentRoomCode = "";
    activeRoom.textContent = "—";
    memberCount.textContent = "0";
    memberList.innerHTML = "";
    chatMessages.innerHTML = "";
    membersMenu.classList.remove("is-open");
  }
}

socket.on("room-joined", ({ message }) => {
  setJoinedUI(true);
  activeRoom.textContent = currentRoomCode;
  joinPanel.classList.add("is-hidden");
  document.body.classList.remove("join-panel-open");
  window.scrollTo({ top: 0, behavior: "smooth" });
  showStatus(message);
});

socket.on("room-left", ({ message }) => {
  setJoinedUI(false);
  showStatus(message);
});

socket.on("user-joined", ({ message }) => {
  showStatus(message);
});

socket.on("user-left", ({ message }) => {
  showStatus(message);
});

socket.on("request-video-state", ({ newMemberSocketId }) => {
  socket.emit("video-state-response", {
    newMemberSocketId,
    currentTime: videoPlayer.currentTime,
    isPlaying: !videoPlayer.paused,
  });
});

socket.on("video-state", ({ currentTime, isPlaying }) => {
  serverSynced = true;
  videoPlayer.currentTime = currentTime;

  if (isPlaying) {
    videoPlayer.play().catch((error) => {
      console.log("Play failed: ", error);
    });
  } else {
    videoPlayer.pause();
  }

  stopServerSyncSoon();
});

socket.on("room-members", ({ members }) => {
  memberList.innerHTML = "";
  memberCount.textContent = members.length;

  members.forEach((member) => {
    const div = document.createElement("div");
    div.classList.add("member-pill");
    div.textContent = member === currentUserName ? `${member} (you)` : member;
    memberList.appendChild(div);
  });
});

membersToggle.addEventListener("click", (event) => {
  event.stopPropagation();
  membersMenu.classList.toggle("is-open");
});

document.addEventListener("click", (event) => {
  if (!membersMenu.contains(event.target) && !membersToggle.contains(event.target)) {
    membersMenu.classList.remove("is-open");
  }
});
