import React, { useEffect, useRef, useState } from "react";
import axios from "axios";

const API_BASE_URL = "http://127.0.0.1:8000";

/* ------------------------------------------------------------------ */
/*  ICONS                                                              */
/* ------------------------------------------------------------------ */
const Icon = ({ path, size = 18, stroke = 1.8 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
    {path}
  </svg>
);

const icons = {
  search: <><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></>,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  send: <><path d="M22 2L11 13" /><path d="M22 2l-7 20-4-9-9-4z" /></>,
  paperclip: <><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" /></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" /></>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></>,
  mic: <><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" /></>,
  users: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
  message: <><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></>,
  trash: <><path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></>,
  back: <><path d="M19 12H5" /><path d="M12 19l-7-7 7-7" /></>,
  close: <><path d="M18 6L6 18" /><path d="M6 6l12 12" /></>,
  check: <><path d="M20 6L9 17l-5-5" /></>,
};

/* ------------------------------------------------------------------ */
/*  MAIN COMPONENT                                                     */
/* ------------------------------------------------------------------ */
const Chat = () => {
  /* =========================================================
     AUTH / USER
  ========================================================= */

  const userId = Number(localStorage.getItem("user_id"));
  const token = localStorage.getItem("access_token");
  const username = localStorage.getItem("username") || "User";

  /* =========================================================
     GROUP STATES
  ========================================================= */

  const [groups, setGroups] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(null);

  const [groupName, setGroupName] = useState("");
  const [selectedMembers, setSelectedMembers] = useState([]);

  const [groupSearch, setGroupSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");

  const [isManagingMembers, setIsManagingMembers] = useState(false);

  /* =========================================================
     CHAT STATES
  ========================================================= */

  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");

  const [loadingGroups, setLoadingGroups] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [socketConnected, setSocketConnected] = useState(false);

  /* =========================================================
     ATTACHMENT STATES
  ========================================================= */

  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);

  const photoInputRef = useRef(null);
  const documentInputRef = useRef(null);

  /* =========================================================
     CONTEXT MENU
  ========================================================= */

  const [contextMenu, setContextMenu] = useState(null);

  /* =========================================================
     REFS
  ========================================================= */

  const socketRef = useRef(null);
  const messagesEndRef = useRef(null);

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  /* =========================================================
     INITIAL LOAD
  ========================================================= */

  useEffect(() => {
    if (!token || !userId) return;
    fetchGroups();
    fetchAllUsers();
  }, []);

  /* =========================================================
     AUTO SCROLL
  ========================================================= */

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  /* =========================================================
     CLOSE CONTEXT MENU
  ========================================================= */

  useEffect(() => {
    const closeMenu = () => setContextMenu(null);
    document.addEventListener("click", closeMenu);
    return () => document.removeEventListener("click", closeMenu);
  }, []);

  /* =========================================================
     WEBSOCKET CONNECTION
  ========================================================= */

  useEffect(() => {
    if (!selectedGroup || isManagingMembers) return;

    const groupId = selectedGroup.id;
    fetchMessageHistory(groupId);

    if (socketRef.current) socketRef.current.close();

    const wsUrl = `ws://127.0.0.1:8000/ws/chat/${groupId}/?token=${token}`;
    console.log("Connecting WebSocket:", wsUrl);

    const socket = new WebSocket(wsUrl);
    socketRef.current = socket;

    socket.onopen = () => {
      console.log("WebSocket connected");
      setSocketConnected(true);
    };

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log("WebSocket message:", data);
        if (data.type !== "chat_message") return;

        const messageId = data.message?.id || null;
        const senderId = Number(data.message?.sender_id);
        const messageText = data.message?.content || "";
        const msgType = data.message?.type || "text";
        const attachmentUrl = data.message?.attachment_url
          ? buildFileUrl(data.message.attachment_url)
          : null;
        const timestamp = data.message?.timestamp
          ? formatTime(data.message.timestamp)
          : formatTime(new Date());
        const timestampMs = data.message?.timestamp
          ? new Date(data.message.timestamp).getTime()
          : Date.now();

        const messageObject = {
          id: messageId || `ws-${Date.now()}-${Math.random()}`,
          sender: data.message?.sender_name || "User",
          sender_id: senderId,
          content: messageText,
          msg_type: msgType,
          attachment_url: attachmentUrl,
          timestamp: timestamp,
          timestampMs: timestampMs,
          isMe: senderId === userId,
        };

        setMessages((previousMessages) => {
          const duplicate = previousMessages.some((msg) => {
            if (messageId && msg.id === messageId) return true;
            if (
              msg.sender_id === senderId &&
              msg.content === messageText &&
              Math.abs((msg.timestampMs || 0) - (messageObject.timestampMs || 0)) < 5000
            )
              return true;
            return false;
          });
          if (duplicate) return previousMessages;
          return [...previousMessages, messageObject];
        });
      } catch (error) {
        console.error("WebSocket parse error:", error);
      }
    };

    socket.onclose = () => {
      console.log("WebSocket disconnected");
      setSocketConnected(false);
    };

    socket.onerror = (error) => {
      console.error("WebSocket error:", error);
      setSocketConnected(false);
    };

    return () => {
      socket.close();
      setSocketConnected(false);
    };
  }, [selectedGroup?.id, isManagingMembers, userId, token]);

  /* =========================================================
     API HELPERS
  ========================================================= */

  const authHeaders = { Authorization: `Bearer ${token}` };

  const buildFileUrl = (filePath) => {
    if (!filePath) return null;
    if (filePath.startsWith("http://") || filePath.startsWith("https://")) return filePath;
    if (filePath.startsWith("/")) return `${API_BASE_URL}${filePath}`;
    return `${API_BASE_URL}/${filePath}`;
  };

  const formatTime = (dateValue) => {
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const formatDate = (dateValue) => {
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" });
  };

  /* =========================================================
     FETCH DATA
  ========================================================= */

  const fetchGroups = async () => {
    try {
      setLoadingGroups(true);
      const response = await axios.get(`${API_BASE_URL}/api/chat/groups/`, { headers: authHeaders });
      setGroups(response.data || []);
    } catch (error) {
      console.error("Failed to load groups:", error);
    } finally {
      setLoadingGroups(false);
    }
  };

  const fetchAllUsers = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/users/`, { headers: authHeaders });
      setAllUsers(response.data || []);
    } catch (error) {
      console.error("Failed to load users:", error);
    }
  };

  const fetchMessageHistory = async (groupId) => {
    try {
      setLoadingMessages(true);
      const response = await axios.get(
        `${API_BASE_URL}/api/chat/groups/${groupId}/messages/`,
        { headers: authHeaders }
      );

      const formattedMessages = (response.data || []).map((msg) => ({
        id: msg.id,
        sender: msg.sender?.username || "User",
        sender_id: Number(msg.sender?.id),
        content: msg.content || "",
        msg_type: msg.message_type || "text",
        attachment_url: msg.attachment ? buildFileUrl(msg.attachment) : null,
        timestamp: formatTime(msg.timestamp),
        timestampMs: new Date(msg.timestamp).getTime(),
        isMe: Number(msg.sender?.id) === userId,
      }));

      setMessages(formattedMessages);
    } catch (error) {
      console.error("Failed to load message history:", error);
      setMessages([]);
    } finally {
      setLoadingMessages(false);
    }
  };

  /* =========================================================
     CREATE GROUP
  ========================================================= */

  const createGroup = async () => {
    if (!groupName.trim()) {
      alert("Please enter a group name.");
      return;
    }

    let memberIds = [...selectedMembers];
    if (!memberIds.includes(userId)) memberIds.push(userId);

    try {
      await axios.post(
        `${API_BASE_URL}/api/chat/groups/`,
        { name: groupName.trim(), member_ids: memberIds },
        { headers: authHeaders }
      );

      setGroupName("");
      setSelectedMembers([]);
      setUserSearch("");
      await fetchGroups();
      alert("Group created successfully.");
    } catch (error) {
      console.error("Create group error:", error);
      alert(error?.response?.data?.detail || "Failed to create group.");
    }
  };

  const toggleMemberSelection = (id) => {
    const numericId = Number(id);
    setSelectedMembers((previous) => {
      if (previous.includes(numericId)) return previous.filter((memberId) => memberId !== numericId);
      return [...previous, numericId];
    });
  };

  /* =========================================================
     UPDATE GROUP MEMBERS
  ========================================================= */

  const updateGroupMembers = async (newMemberIds) => {
    if (!selectedGroup) return;
    try {
      await axios.put(
        `${API_BASE_URL}/api/chat/groups/${selectedGroup.id}/`,
        { member_ids: newMemberIds },
        { headers: authHeaders }
      );

      await fetchGroups();

      const updatedGroups = await axios.get(
        `${API_BASE_URL}/api/chat/groups/`,
        { headers: authHeaders }
      );

      const updatedGroup = updatedGroups.data.find((group) => group.id === selectedGroup.id);
      if (updatedGroup) setSelectedGroup(updatedGroup);
      setIsManagingMembers(false);
    } catch (error) {
      console.error("Update members error:", error);
      alert("Failed to update group members.");
    }
  };

  /* =========================================================
     SEND TEXT MESSAGE
  ========================================================= */

  const sendMessage = (event) => {
    event.preventDefault();
    const text = newMessage.trim();
    if (!text) return;

    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) {
      alert("Chat connection is not available. Please try again.");
      return;
    }

    socketRef.current.send(
      JSON.stringify({ type: "text", message: text, sender_id: userId })
    );
    setNewMessage("");
  };

  const handleInputKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage(event);
    }
  };

  /* =========================================================
     VOICE RECORDING
  ========================================================= */

  const startRecording = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert("Your browser does not support microphone recording.");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      let mimeType = "audio/webm";
      if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
        mimeType = "audio/webm;codecs=opus";
      } else if (MediaRecorder.isTypeSupported("audio/webm")) {
        mimeType = "audio/webm";
      }

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      recorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        stream.getTracks().forEach((track) => track.stop());
        await sendVoiceMessage(audioBlob);
      };

      recorder.start();
      setIsRecording(true);
      setShowAttachMenu(false);
    } catch (error) {
      console.error("Recording error:", error);
      alert("Microphone access was denied or is unavailable.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const sendVoiceMessage = async (audioBlob) => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) {
      alert("Chat connection is not available.");
      return;
    }
    try {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64Audio = reader.result;
        socketRef.current.send(
          JSON.stringify({ type: "voice", audio_data: base64Audio, sender_id: userId })
        );
      };
      reader.readAsDataURL(audioBlob);
    } catch (error) {
      console.error("Voice message error:", error);
    }
  };

  /* =========================================================
     FILE SELECT
  ========================================================= */

  const handleFileSelect = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setShowAttachMenu(false);
  };

  const removeSelectedFile = () => {
    setSelectedFile(null);
    if (photoInputRef.current) photoInputRef.current.value = "";
    if (documentInputRef.current) documentInputRef.current.value = "";
  };

  /* =========================================================
     DELETE MESSAGE
  ========================================================= */

  const handleContextMenu = (event, message) => {
    event.preventDefault();
    setContextMenu({
      x: event.clientX,
      y: event.clientY,
      messageId: message.id,
      isMe: message.isMe,
    });
  };

  const deleteMessage = async (deleteForAll) => {
    if (!contextMenu) return;
    try {
      await axios.post(
        `${API_BASE_URL}/api/chat/messages/${contextMenu.messageId}/delete/`,
        { delete_for_all: deleteForAll },
        { headers: authHeaders }
      );
      setMessages((previousMessages) =>
        previousMessages.filter((message) => message.id !== contextMenu.messageId)
      );
    } catch (error) {
      console.error("Delete message error:", error);
      alert("Failed to delete message.");
    } finally {
      setContextMenu(null);
    }
  };

  /* =========================================================
     FILTERS
  ========================================================= */

  const filteredGroups = groups.filter((group) =>
    group.name?.toLowerCase().includes(groupSearch.toLowerCase())
  );

  const filteredUsers = allUsers.filter((user) =>
    user.username?.toLowerCase().includes(userSearch.toLowerCase())
  );

  const getLastMessage = (group) => {
    if (selectedGroup?.id === group.id && messages.length) {
      const last = messages[messages.length - 1];
      if (last.msg_type === "audio") return "🎤 Voice message";
      return last.content || "";
    }
    return "No messages yet";
  };

  /* =========================================================
     LOGIN CHECK
  ========================================================= */

  if (!token || !userId) {
    return (
      <div className="ch-state">
        <div className="ch-state-icon">
          <Icon path={icons.message} size={28} />
        </div>
        <p style={{ fontWeight: 600, color: "#374151" }}>Please log in</p>
        <p style={{ fontSize: 12.5 }}>You need to be authenticated to use Team Chat.</p>
      </div>
    );
  }

  /* =========================================================
     RENDER
  ========================================================= */

  return (
    <>
      <style>{`
        .ch-root {
          --gold: #C99A32;
          --gold-soft: #FCF5E7;
          --navy: #0F2B48;
          --navy-2: #163E64;
          --ink: #1F2A37;
          --muted: #6B7280;
          --line: #E5E7EB;
          --chat-bg: #F6F4EF;
          font-family: "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: var(--ink);
          height: calc(100vh - 105px);
          min-height: 620px;
          padding: 18px;
          box-sizing: border-box;
          background: #f4f6f8;
        }
        .ch-root * { box-sizing: border-box; }

        .ch-container {
          width: 100%; height: 100%;
          display: flex; overflow: hidden;
          border: 1px solid var(--line);
          border-radius: 16px;
          background: #fff;
          box-shadow: 0 8px 30px rgba(20, 43, 62, .08);
        }

        /* ================= SIDEBAR ================= */
        .ch-sidebar {
          width: 340px; min-width: 300px;
          display: flex; flex-direction: column;
          border-right: 1px solid var(--line);
          background: #FAFBFC;
        }

        .ch-sidebar-head {
          padding: 18px 20px;
          display: flex; align-items: center; justify-content: space-between;
          gap: 12px;
          background: linear-gradient(135deg, #0A2542 0%, #153E66 100%);
          color: #fff;
          position: relative; overflow: hidden;
        }
        .ch-sidebar-head::before {
          content: ""; position: absolute;
          right: -50px; top: -50px; width: 160px; height: 160px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(201,154,50,.35), transparent 65%);
          pointer-events: none;
        }
        .ch-sidebar-head-left { position: relative; z-index: 1; min-width: 0; }
        .ch-sidebar-title {
          margin: 0; color: #fff;
          font-family: Georgia, serif; font-size: 21px; font-weight: 700;
          letter-spacing: .3px;
        }
        .ch-sidebar-user {
          margin-top: 4px; font-size: 11.5px; color: rgba(255,255,255,.7);
          display: flex; align-items: center; gap: 6px;
        }
        .ch-sidebar-user::before {
          content: ""; width: 6px; height: 6px; border-radius: 50%;
          background: #22C55E;
          box-shadow: 0 0 8px rgba(34,197,94,.8);
        }
        .ch-user-avatar {
          position: relative; z-index: 1;
          width: 42px; height: 42px;
          border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          background: var(--gold);
          color: #fff;
          font-weight: 700; font-size: 16px;
          border: 2px solid rgba(255,255,255,.25);
          box-shadow: 0 4px 12px rgba(0,0,0,.2);
        }

        /* Search */
        .ch-search-wrap {
          padding: 14px 16px 0;
        }
        .ch-search {
          position: relative;
          height: 40px;
          display: flex; align-items: center;
          border-radius: 10px;
          background: #fff;
          border: 1.5px solid var(--line);
          padding: 0 12px;
          transition: border-color .18s ease, box-shadow .18s ease;
        }
        .ch-search:focus-within {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }
        .ch-search-icon {
          color: #9CA3AF;
          display: flex; align-items: center;
          margin-right: 8px;
        }
        .ch-search input {
          flex: 1; min-width: 0;
          border: none; outline: none;
          background: transparent;
          font-size: 13px; font-family: inherit;
          color: var(--ink);
        }
        .ch-search input::placeholder { color: #9CA3AF; }

        /* Create group card */
        .ch-create-box {
          margin: 14px 16px 12px;
          padding: 14px;
          border-radius: 12px;
          background: #fff;
          border: 1px solid var(--line);
          box-shadow: 0 2px 8px rgba(20, 43, 62, .03);
        }
        .ch-create-title {
          display: flex; align-items: center; gap: 8px;
          font-size: 12.5px; font-weight: 700;
          color: var(--navy);
          margin-bottom: 10px;
        }
        .ch-create-title-icon {
          width: 24px; height: 24px; border-radius: 6px;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
        }
        .ch-input {
          width: 100%; height: 38px;
          padding: 0 12px;
          border: 1.5px solid var(--line); border-radius: 9px;
          outline: none;
          font-size: 12.5px; font-family: inherit;
          color: var(--ink);
          background: #fff;
          margin-bottom: 8px;
          transition: border-color .18s ease, box-shadow .18s ease;
        }
        .ch-input:focus {
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }
        .ch-input::placeholder { color: #9CA3AF; }

        .ch-member-picker {
          height: 96px; overflow-y: auto;
          border: 1px solid var(--line);
          border-radius: 9px;
          padding: 6px;
          margin-bottom: 8px;
          background: #FAFBFC;
        }
        .ch-member-picker::-webkit-scrollbar { width: 5px; }
        .ch-member-picker::-webkit-scrollbar-thumb {
          background: #D1D5DB; border-radius: 3px;
        }
        .ch-member-row {
          display: flex; align-items: center; gap: 8px;
          padding: 6px 8px; border-radius: 7px;
          font-size: 12.5px; color: #374151;
          cursor: pointer;
          transition: background .15s ease;
        }
        .ch-member-row:hover { background: #F3F4F6; }
        .ch-member-row input {
          accent-color: var(--gold);
          cursor: pointer;
        }
        .ch-member-row span {
          min-width: 0;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .ch-selected-count {
          font-size: 11.5px; color: #8A6A1E;
          background: var(--gold-soft);
          padding: 5px 10px; border-radius: 999px;
          display: inline-flex; align-items: center; gap: 5px;
          margin-bottom: 10px;
          font-weight: 600;
        }
        .ch-selected-count::before {
          content: ""; width: 5px; height: 5px; border-radius: 50%;
          background: var(--gold);
        }
        .ch-create-btn {
          width: 100%; height: 40px;
          border: none; border-radius: 10px;
          background: var(--gold); color: #fff;
          font-size: 13px; font-weight: 700;
          cursor: pointer;
          display: inline-flex; align-items: center; justify-content: center; gap: 8px;
          box-shadow: 0 6px 14px rgba(201, 154, 50, .3);
          transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
        }
        .ch-create-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 22px rgba(201, 154, 50, .42);
        }
        .ch-create-btn:active { transform: translateY(0); }

        /* Group list */
        .ch-group-list {
          flex: 1; overflow-y: auto;
          padding: 6px 10px 12px;
        }
        .ch-group-list::-webkit-scrollbar { width: 6px; }
        .ch-group-list::-webkit-scrollbar-thumb {
          background: #D1D5DB; border-radius: 3px;
        }
        .ch-group-list::-webkit-scrollbar-thumb:hover { background: #9CA3AF; }

        .ch-group-item {
          display: flex; align-items: center; gap: 12px;
          padding: 12px;
          margin-bottom: 4px;
          border-radius: 11px;
          cursor: pointer;
          position: relative;
          transition: background .18s ease, transform .18s ease;
        }
        .ch-group-item:hover { background: #F3F4F6; transform: translateX(2px); }
        .ch-group-item.active {
          background: linear-gradient(90deg, rgba(201,154,50,.14), rgba(201,154,50,.06));
        }
        .ch-group-item.active::before {
          content: ""; position: absolute; left: 0; top: 50%; transform: translateY(-50%);
          width: 4px; height: 60%; border-radius: 0 4px 4px 0;
          background: var(--gold);
        }
        .ch-group-avatar {
          width: 44px; height: 44px; min-width: 44px;
          border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          background: linear-gradient(135deg, #DBEAFE, #BFDBFE);
          color: #1D4ED8;
          font-weight: 700; font-size: 15px;
          box-shadow: inset 0 0 0 2px rgba(255,255,255,.6);
        }
        .ch-group-item.active .ch-group-avatar {
          background: linear-gradient(135deg, var(--gold), #B88A28);
          color: #fff;
          box-shadow: 0 4px 12px rgba(201, 154, 50, .35);
        }
        .ch-group-info { flex: 1; min-width: 0; }
        .ch-group-name {
          font-size: 13.5px; font-weight: 700; color: var(--navy);
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .ch-group-last {
          margin-top: 3px;
          font-size: 11.5px; color: var(--muted);
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .ch-group-count {
          padding: 3px 8px; border-radius: 999px;
          background: #F3F4F6; color: #6B7280;
          font-size: 10.5px; font-weight: 700;
          display: inline-flex; align-items: center; gap: 4px;
        }
        .ch-group-item.active .ch-group-count {
          background: var(--gold);
          color: #fff;
        }

        .ch-empty-text {
          text-align: center;
          color: var(--muted);
          font-size: 12.5px;
          padding: 28px 16px;
          display: flex; flex-direction: column; align-items: center; gap: 8px;
        }
        .ch-empty-icon {
          width: 44px; height: 44px; border-radius: 50%;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
        }

        /* ================= CHAT AREA ================= */
        .ch-area {
          flex: 1; min-width: 0;
          position: relative;
          display: flex; flex-direction: column;
          background: var(--chat-bg);
          background-image:
            radial-gradient(circle at 20% 20%, rgba(201,154,50,.04) 0%, transparent 50%),
            radial-gradient(circle at 80% 80%, rgba(15,43,72,.04) 0%, transparent 50%);
        }

        /* Welcome */
        .ch-welcome {
          flex: 1;
          display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          text-align: center; color: var(--muted);
          padding: 40px;
        }
        .ch-welcome-icon {
          width: 84px; height: 84px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          background: #fff;
          color: var(--gold);
          margin-bottom: 18px;
          box-shadow: 0 12px 30px rgba(20, 43, 62, .1);
          border: 2px solid var(--gold-soft);
        }
        .ch-welcome-title {
          margin: 0; color: var(--navy);
          font-family: Georgia, serif; font-size: 24px; font-weight: 700;
        }
        .ch-welcome-text {
          font-size: 13px; margin-top: 8px; max-width: 320px; line-height: 1.55;
        }

        /* Header */
        .ch-header {
          min-height: 74px; padding: 0 22px;
          display: flex; align-items: center; justify-content: space-between;
          gap: 16px;
          background: #fff;
          border-bottom: 1px solid var(--line);
          position: relative;
          flex-wrap: wrap;
        }
        .ch-header-left {
          display: flex; align-items: center; gap: 12px;
          min-width: 0;
        }
        .ch-header-avatar {
          width: 44px; height: 44px; min-width: 44px;
          border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          background: linear-gradient(135deg, #DBEAFE, #BFDBFE);
          color: #1D4ED8;
          font-weight: 700; font-size: 15px;
          box-shadow: inset 0 0 0 2px rgba(255,255,255,.6);
        }
        .ch-header-name {
          font-weight: 700; color: var(--navy); font-size: 15px;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .ch-header-members {
          font-size: 11.5px; color: var(--muted); margin-top: 3px;
          display: inline-flex; align-items: center; gap: 5px;
        }
        .ch-header-right {
          display: flex; align-items: center; gap: 14px;
          flex-wrap: wrap;
        }
        .ch-status {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 5px 12px; border-radius: 999px;
          font-size: 11px; font-weight: 700;
          background: #F3F4F6;
        }
        .ch-status.connected { background: #DCFCE7; color: #166534; }
        .ch-status.disconnected { background: #FEE2E2; color: #991B1B; }
        .ch-status-dot {
          width: 7px; height: 7px; border-radius: 50%;
          background: currentColor;
          box-shadow: 0 0 6px currentColor;
        }
        .ch-status.connected .ch-status-dot {
          animation: ch-pulse 1.6s ease-in-out infinite;
        }
        @keyframes ch-pulse {
          0%,100% { opacity: 1; }
          50% { opacity: .4; }
        }

        .ch-manage-btn {
          display: inline-flex; align-items: center; gap: 6px;
          height: 38px; padding: 0 16px;
          border: 1.5px solid var(--line); border-radius: 10px;
          background: #fff; color: var(--navy);
          font-size: 12.5px; font-weight: 700;
          cursor: pointer;
          transition: all .18s ease;
          font-family: inherit;
        }
        .ch-manage-btn:hover {
          background: var(--gold-soft);
          border-color: var(--gold);
          color: #8A6A1E;
          transform: translateY(-1px);
        }

        /* Messages */
        .ch-messages {
          flex: 1; overflow-y: auto;
          padding: 24px 26px;
          display: flex; flex-direction: column;
        }
        .ch-messages::-webkit-scrollbar { width: 8px; }
        .ch-messages::-webkit-scrollbar-thumb {
          background: #D1D5DB; border-radius: 4px;
        }
        .ch-messages::-webkit-scrollbar-thumb:hover { background: #9CA3AF; }

        .ch-message-loading {
          text-align: center; color: var(--muted);
          padding-top: 40px; font-size: 13px;
          display: flex; flex-direction: column; align-items: center; gap: 10px;
        }
        .ch-spinner {
          width: 32px; height: 32px; border-radius: 50%;
          border: 3px solid var(--line); border-top-color: var(--gold);
          animation: ch-spin .8s linear infinite;
        }
        @keyframes ch-spin { to { transform: rotate(360deg); } }

        .ch-no-messages {
          height: 100%;
          display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          color: var(--muted); gap: 10px;
        }
        .ch-no-messages-icon {
          width: 68px; height: 68px; border-radius: 50%;
          background: #fff; color: var(--gold);
          display: flex; align-items: center; justify-content: center;
          box-shadow: 0 10px 24px rgba(20,43,62,.08);
          font-size: 30px;
        }
        .ch-no-messages-title {
          font-size: 15px; font-weight: 700; color: var(--navy);
        }
        .ch-no-messages-text { font-size: 12.5px; }

        /* Date divider */
        .ch-date-divider {
          display: flex; align-items: center; gap: 12px;
          margin: 16px 0; color: var(--muted);
          font-size: 10.5px; font-weight: 700;
          letter-spacing: .8px; text-transform: uppercase;
        }
        .ch-date-divider::before,
        .ch-date-divider::after {
          content: ""; flex: 1; height: 1px;
          background: linear-gradient(90deg, transparent, rgba(20,43,62,.1), transparent);
        }
        .ch-date-divider span {
          padding: 4px 12px; border-radius: 999px;
          background: #fff;
          border: 1px solid var(--line);
          color: #6B7280;
        }

        /* Message row */
        .ch-msg-row {
          display: flex; width: 100%;
          margin-bottom: 10px;
        }
        .ch-msg-bubble {
          max-width: 68%;
          padding: 10px 14px 8px;
          border-radius: 16px;
          box-shadow: 0 1px 3px rgba(20, 43, 62, .06);
          word-break: break-word;
          position: relative;
          animation: ch-msg-in .25s ease both;
        }
        @keyframes ch-msg-in {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .ch-msg-bubble.mine {
          background: linear-gradient(135deg, #FEF3C7, #FCD97E);
          color: #4B3808;
          border-bottom-right-radius: 4px;
        }
        .ch-msg-bubble.theirs {
          background: #fff;
          color: var(--ink);
          border-bottom-left-radius: 4px;
        }
        .ch-sender-name {
          font-size: 11px; font-weight: 700;
          color: #2C6FB5;
          margin-bottom: 4px;
        }
        .ch-msg-text {
          font-size: 13.5px; line-height: 1.5;
          white-space: pre-wrap;
        }
        .ch-msg-time {
          margin-top: 5px;
          display: flex; align-items: center; justify-content: flex-end;
          gap: 5px;
          font-size: 9.5px;
          color: #8B939B;
        }
        .ch-msg-bubble.mine .ch-msg-time { color: #8A6A1E; }
        .ch-check {
          color: #22C55E;
          font-size: 10px;
          font-weight: 700;
        }
        .ch-audio {
          display: flex; align-items: center; gap: 8px;
          padding: 2px 0;
        }
        .ch-audio-icon {
          width: 32px; height: 32px; border-radius: 50%;
          background: rgba(255,255,255,.5);
          display: flex; align-items: center; justify-content: center;
          color: var(--gold);
          flex: 0 0 32px;
        }
        .ch-audio-player {
          width: 220px; max-width: 100%; height: 36px;
        }
        .ch-msg-img {
          display: block;
          max-width: 280px; max-height: 300px;
          border-radius: 10px;
          box-shadow: 0 4px 12px rgba(0,0,0,.12);
        }

        /* Input area */
        .ch-input-area {
          min-height: 74px; padding: 14px 20px;
          display: flex; align-items: center; gap: 10px;
          background: #fff;
          border-top: 1px solid var(--line);
          position: relative;
        }
        .ch-attach-wrap { position: relative; }
        .ch-attach-btn {
          width: 42px; height: 42px;
          border: none; border-radius: 50%;
          background: #F3F4F6; color: var(--muted);
          cursor: pointer; font-size: 17px;
          display: flex; align-items: center; justify-content: center;
          transition: all .18s ease;
        }
        .ch-attach-btn:hover {
          background: var(--gold-soft);
          color: var(--gold);
          transform: rotate(15deg) scale(1.05);
        }
        .ch-attach-menu {
          position: absolute; bottom: 54px; left: 0;
          width: 200px;
          background: #fff;
          border: 1px solid var(--line);
          border-radius: 12px;
          box-shadow: 0 14px 34px rgba(20,43,62,.18);
          padding: 6px;
          z-index: 50;
          animation: ch-menu-in .2s ease both;
        }
        @keyframes ch-menu-in {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .ch-attach-item {
          width: 100%;
          display: flex; align-items: center; gap: 10px;
          padding: 10px 12px;
          border: none; background: transparent;
          border-radius: 8px;
          font-size: 13px; color: #374151;
          cursor: pointer;
          text-align: left;
          transition: background .15s ease;
          font-family: inherit;
        }
        .ch-attach-item:hover {
          background: var(--gold-soft);
          color: #8A6A1E;
        }
        .ch-attach-item-icon {
          width: 28px; height: 28px; border-radius: 8px;
          display: flex; align-items: center; justify-content: center;
          background: #F3F4F6; color: var(--muted);
        }
        .ch-attach-item:hover .ch-attach-item-icon {
          background: var(--gold);
          color: #fff;
        }
        .ch-hidden-input { display: none; }

        .ch-message-input {
          flex: 1; min-width: 0;
          height: 44px;
          border: 1.5px solid var(--line); border-radius: 22px;
          outline: none;
          padding: 0 18px;
          font-size: 13.5px; font-family: inherit;
          color: var(--ink);
          background: #FAFBFC;
          transition: border-color .18s ease, box-shadow .18s ease, background .18s ease;
        }
        .ch-message-input:focus {
          background: #fff;
          border-color: var(--gold);
          box-shadow: 0 0 0 3px rgba(201, 154, 50, .14);
        }
        .ch-message-input::placeholder { color: #9CA3AF; }

        .ch-send-btn {
          height: 44px; padding: 0 22px;
          border: none; border-radius: 22px;
          background: var(--gold); color: #fff;
          font-size: 13px; font-weight: 700;
          cursor: pointer;
          display: inline-flex; align-items: center; gap: 7px;
          box-shadow: 0 6px 14px rgba(201, 154, 50, .3);
          transition: transform .18s ease, box-shadow .18s ease, opacity .18s ease;
          font-family: inherit;
        }
        .ch-send-btn:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 10px 22px rgba(201, 154, 50, .42);
        }
        .ch-send-btn:disabled { cursor: not-allowed; }

        /* Recording */
        .ch-recording {
          min-height: 48px; padding: 0 20px;
          display: flex; align-items: center; justify-content: space-between;
          gap: 12px;
          background: #FEF2F2;
          border-top: 1px solid #FECACA;
        }
        .ch-recording-left {
          display: flex; align-items: center; gap: 10px;
          color: #991B1B; font-size: 12.5px; font-weight: 600;
        }
        .ch-recording-dot {
          width: 10px; height: 10px; border-radius: 50%;
          background: #DC2626;
          box-shadow: 0 0 0 0 rgba(220, 38, 38, .55);
          animation: ch-rec 1.2s infinite;
        }
        @keyframes ch-rec {
          0%   { box-shadow: 0 0 0 0 rgba(220, 38, 38, .55); }
          70%  { box-shadow: 0 0 0 12px rgba(220, 38, 38, 0); }
          100% { box-shadow: 0 0 0 0 rgba(220, 38, 38, 0); }
        }
        .ch-stop-btn {
          border: none; border-radius: 8px;
          background: #DC2626; color: #fff;
          padding: 7px 14px;
          font-size: 12px; font-weight: 700;
          cursor: pointer;
          transition: background .18s ease;
          font-family: inherit;
        }
        .ch-stop-btn:hover { background: #B91C1C; }

        /* Selected file */
        .ch-file-bar {
          padding: 10px 20px;
          display: flex; align-items: center; justify-content: space-between;
          gap: 12px;
          background: #F9FAFB;
          border-top: 1px solid var(--line);
        }
        .ch-file-info {
          display: flex; align-items: center; gap: 9px;
          font-size: 12.5px; color: #374151;
          min-width: 0;
        }
        .ch-file-icon {
          width: 28px; height: 28px; border-radius: 7px;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
          flex: 0 0 28px;
        }
        .ch-file-name {
          font-weight: 600;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
          max-width: 320px;
        }
        .ch-file-size { color: var(--muted); }
        .ch-file-remove {
          border: none; background: transparent;
          color: #DC2626; font-size: 20px;
          cursor: pointer; line-height: 1;
          width: 28px; height: 28px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          transition: background .15s ease;
        }
        .ch-file-remove:hover { background: #FEE2E2; }

        /* Member management */
        .ch-manage {
          flex: 1; overflow-y: auto;
          padding: 28px;
          background: #fff;
        }
        .ch-manage-head { margin-bottom: 22px; }
        .ch-manage-title {
          margin: 0; color: var(--navy);
          font-family: Georgia, serif; font-size: 22px; font-weight: 700;
        }
        .ch-manage-sub {
          margin: 8px 0 0;
          color: var(--muted); font-size: 13px;
        }
        .ch-manage-sub strong { color: var(--navy); }
        .ch-manage-list {
          max-width: 780px;
          border: 1px solid var(--line); border-radius: 14px;
          overflow: hidden;
          box-shadow: 0 4px 14px rgba(20,43,62,.04);
        }
        .ch-manage-row {
          display: flex; align-items: center; justify-content: space-between;
          gap: 14px;
          padding: 14px 18px;
          border-bottom: 1px solid #F1F3F6;
          transition: background .15s ease;
        }
        .ch-manage-row:last-child { border-bottom: none; }
        .ch-manage-row:hover { background: #FBFCFE; }
        .ch-manage-user {
          display: flex; align-items: center; gap: 12px;
          min-width: 0;
        }
        .ch-manage-avatar {
          width: 38px; height: 38px; min-width: 38px;
          border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          background: linear-gradient(135deg, #DBEAFE, #BFDBFE);
          color: #1D4ED8;
          font-weight: 700; font-size: 13px;
        }
        .ch-manage-name {
          font-weight: 700; color: var(--navy); font-size: 13.5px;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .ch-manage-you {
          font-size: 10.5px; color: var(--gold); margin-top: 2px;
          font-weight: 700; letter-spacing: .3px;
        }
        .ch-manage-btn-sm {
          display: inline-flex; align-items: center; gap: 6px;
          height: 34px; padding: 0 14px;
          border-radius: 9px; border: 1px solid transparent;
          font-size: 12px; font-weight: 700;
          cursor: pointer;
          transition: all .15s ease;
          font-family: inherit;
        }
        .ch-manage-btn-sm.add {
          background: #DCFCE7; color: #166534;
          border-color: #BBF7D0;
        }
        .ch-manage-btn-sm.add:hover { background: #BBF7D0; }
        .ch-manage-btn-sm.remove {
          background: #FEE2E2; color: #991B1B;
          border-color: #FECACA;
        }
        .ch-manage-btn-sm.remove:hover { background: #FECACA; }
        .ch-manage-btn-sm.you {
          background: #F3F4F6; color: #9CA3AF;
          cursor: not-allowed;
        }

        /* Context menu */
        .ch-context {
          position: fixed;
          width: 190px;
          background: #fff;
          border: 1px solid var(--line);
          border-radius: 12px;
          box-shadow: 0 14px 34px rgba(20, 43, 62, .18);
          padding: 6px;
          z-index: 9999;
          animation: ch-menu-in .18s ease both;
        }
        .ch-context-item {
          width: 100%;
          display: flex; align-items: center; gap: 10px;
          padding: 10px 12px;
          border: none; background: transparent;
          border-radius: 8px;
          font-size: 12.5px; color: #374151;
          cursor: pointer;
          text-align: left;
          transition: background .15s ease;
          font-family: inherit;
        }
        .ch-context-item:hover { background: #FEF2F2; color: #991B1B; }
        .ch-context-item.danger { color: #DC2626; font-weight: 600; }

        /* Auth state */
        .ch-state {
          display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          gap: 12px;
          padding: 80px 20px;
          color: var(--muted);
          font-size: 13px;
        }
        .ch-state-icon {
          width: 64px; height: 64px; border-radius: 50%;
          background: var(--gold-soft); color: var(--gold);
          display: flex; align-items: center; justify-content: center;
        }

        /* Responsive */
        @media (max-width: 1000px) {
          .ch-sidebar { width: 300px; min-width: 260px; }
        }
        @media (max-width: 760px) {
          .ch-root { padding: 0; height: calc(100vh - 67px); }
          .ch-container { border-radius: 0; border: none; }
          .ch-sidebar { width: 100%; min-width: 0; position: absolute; inset: 0; z-index: 10; }
          .ch-sidebar.hidden { display: none; }
          .ch-area { position: absolute; inset: 0; z-index: 5; }
          .ch-msg-bubble { max-width: 82%; }
          .ch-msg-img { max-width: 220px; }
          .ch-audio-player { width: 160px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .ch-msg-bubble,
          .ch-attach-menu,
          .ch-context,
          .ch-spinner,
          .ch-status.connected .ch-status-dot,
          .ch-recording-dot { animation: none !important; }
          .ch-create-btn:hover,
          .ch-send-btn:hover:not(:disabled),
          .ch-manage-btn:hover,
          .ch-group-item:hover { transform: none; }
        }
      `}</style>

      <div className="ch-root">
        <div className="ch-container">
          {/* ================= LEFT SIDEBAR ================= */}
          <aside className="ch-sidebar">
            <div className="ch-sidebar-head">
              <div className="ch-sidebar-head-left">
                <h2 className="ch-sidebar-title">Chats</h2>
                <div className="ch-sidebar-user">{username}</div>
              </div>
              <div className="ch-user-avatar">
                {username.charAt(0).toUpperCase()}
              </div>
            </div>

            <div className="ch-search-wrap">
              <div className="ch-search">
                <span className="ch-search-icon">
                  <Icon path={icons.search} size={15} />
                </span>
                <input
                  type="text"
                  placeholder="Search groups..."
                  value={groupSearch}
                  onChange={(event) => setGroupSearch(event.target.value)}
                />
              </div>
            </div>

            <div className="ch-create-box">
              <div className="ch-create-title">
                <span className="ch-create-title-icon">
                  <Icon path={icons.plus} size={13} />
                </span>
                Create New Group
              </div>
              <input
                type="text"
                className="ch-input"
                placeholder="Group name"
                value={groupName}
                onChange={(event) => setGroupName(event.target.value)}
              />
              <input
                type="text"
                className="ch-input"
                placeholder="Search members..."
                value={userSearch}
                onChange={(event) => setUserSearch(event.target.value)}
              />
              <div className="ch-member-picker">
                {filteredUsers.length === 0 ? (
                  <div style={{ padding: 10, fontSize: 12, color: "#9CA3AF", textAlign: "center" }}>
                    No users found
                  </div>
                ) : (
                  filteredUsers.map((user) => {
                    const checked = selectedMembers.includes(Number(user.id));
                    return (
                      <label key={user.id} className="ch-member-row">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMemberSelection(user.id)}
                        />
                        <span>{user.username}</span>
                      </label>
                    );
                  })
                )}
              </div>
              {selectedMembers.length > 0 && (
                <div className="ch-selected-count">
                  {selectedMembers.length} member{selectedMembers.length !== 1 ? "s" : ""} selected
                </div>
              )}
              <button onClick={createGroup} className="ch-create-btn">
                <Icon path={icons.plus} size={14} />
                Create Group
              </button>
            </div>

            <div className="ch-group-list">
              {loadingGroups ? (
                <div className="ch-empty-text">
                  <div className="ch-spinner" />
                  Loading groups…
                </div>
              ) : filteredGroups.length === 0 ? (
                <div className="ch-empty-text">
                  <div className="ch-empty-icon">
                    <Icon path={icons.message} size={20} />
                  </div>
                  <div>No groups found</div>
                </div>
              ) : (
                filteredGroups.map((group) => {
                  const active = selectedGroup?.id === group.id;
                  return (
                    <div
                      key={group.id}
                      onClick={() => {
                        setSelectedGroup(group);
                        setIsManagingMembers(false);
                        setMessages([]);
                      }}
                      className={`ch-group-item ${active ? "active" : ""}`}
                    >
                      <div className="ch-group-avatar">
                        {group.name?.charAt(0).toUpperCase() || "G"}
                      </div>
                      <div className="ch-group-info">
                        <div className="ch-group-name">{group.name}</div>
                        <div className="ch-group-last">{getLastMessage(group)}</div>
                      </div>
                      <div className="ch-group-count">
                        <Icon path={icons.users} size={10} />
                        {group.members?.length || 0}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </aside>

          {/* ================= RIGHT CHAT AREA ================= */}
          <main className="ch-area">
            {!selectedGroup ? (
              <div className="ch-welcome">
                <div className="ch-welcome-icon">
                  <Icon path={icons.message} size={34} />
                </div>
                <h2 className="ch-welcome-title">Team Chat</h2>
                <p className="ch-welcome-text">
                  Select a group from the left to start chatting with your team.
                </p>
              </div>
            ) : (
              <>
                <header className="ch-header">
                  <div className="ch-header-left">
                    <div className="ch-header-avatar">
                      {selectedGroup.name?.charAt(0).toUpperCase() || "G"}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="ch-header-name">{selectedGroup.name}</div>
                      <div className="ch-header-members">
                        <Icon path={icons.users} size={11} />
                        {selectedGroup.members?.length || 0} members
                      </div>
                    </div>
                  </div>
                  <div className="ch-header-right">
                    <div className={`ch-status ${socketConnected ? "connected" : "disconnected"}`}>
                      <span className="ch-status-dot" />
                      {socketConnected ? "Connected" : "Disconnected"}
                    </div>
                    <button
                      className="ch-manage-btn"
                      onClick={() => setIsManagingMembers(!isManagingMembers)}
                    >
                      {isManagingMembers ? (
                        <>
                          <Icon path={icons.back} size={13} />
                          Back to Chat
                        </>
                      ) : (
                        <>
                          <Icon path={icons.users} size={13} />
                          Manage Members
                        </>
                      )}
                    </button>
                  </div>
                </header>

                {isManagingMembers ? (
                  <div className="ch-manage">
                    <div className="ch-manage-head">
                      <h3 className="ch-manage-title">Manage Group Members</h3>
                      <p className="ch-manage-sub">
                        Add or remove members from <strong>{selectedGroup.name}</strong>
                      </p>
                    </div>
                    <div className="ch-manage-list">
                      {allUsers.map((user) => {
                        const isMember = selectedGroup.members?.some(
                          (member) => Number(member.id) === Number(user.id)
                        );
                        const isCurrentUser = Number(user.id) === userId;
                        return (
                          <div key={user.id} className="ch-manage-row">
                            <div className="ch-manage-user">
                              <div className="ch-manage-avatar">
                                {user.username?.charAt(0).toUpperCase()}
                              </div>
                              <div style={{ minWidth: 0 }}>
                                <div className="ch-manage-name">{user.username}</div>
                                {isCurrentUser && <div className="ch-manage-you">You</div>}
                              </div>
                            </div>
                            <button
                              disabled={isCurrentUser}
                              onClick={() => {
                                const currentMembers = (selectedGroup.members || []).map(
                                  (member) => Number(member.id)
                                );
                                let nextMembers;
                                if (isMember) {
                                  nextMembers = currentMembers.filter((id) => id !== Number(user.id));
                                } else {
                                  nextMembers = [...currentMembers, Number(user.id)];
                                }
                                updateGroupMembers(nextMembers);
                              }}
                              className={`ch-manage-btn-sm ${
                                isCurrentUser ? "you" : isMember ? "remove" : "add"
                              }`}
                            >
                              {isCurrentUser ? "You" : isMember ? "Remove" : "Add"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="ch-messages">
                      {loadingMessages ? (
                        <div className="ch-message-loading">
                          <div className="ch-spinner" />
                          Loading messages…
                        </div>
                      ) : messages.length === 0 ? (
                        <div className="ch-no-messages">
                          <div className="ch-no-messages-icon">👋</div>
                          <div className="ch-no-messages-title">No messages yet</div>
                          <div className="ch-no-messages-text">
                            Start the conversation with your team.
                          </div>
                        </div>
                      ) : (
                        <>
                          {messages.map((message, index) => {
                            const showDate =
                              index === 0 ||
                              formatDate(message.timestampMs) !==
                                formatDate(messages[index - 1].timestampMs);
                            return (
                              <React.Fragment key={message.id || index}>
                                {showDate && (
                                  <div className="ch-date-divider">
                                    <span>{formatDate(message.timestampMs)}</span>
                                  </div>
                                )}
                                <div
                                  onContextMenu={(event) => handleContextMenu(event, message)}
                                  className="ch-msg-row"
                                  style={{
                                    justifyContent: message.isMe ? "flex-end" : "flex-start",
                                  }}
                                >
                                  <div className={`ch-msg-bubble ${message.isMe ? "mine" : "theirs"}`}>
                                    {!message.isMe && (
                                      <div className="ch-sender-name">{message.sender}</div>
                                    )}
                                    {message.msg_type === "audio" ? (
                                      <div className="ch-audio">
                                        <span className="ch-audio-icon">
                                          <Icon path={icons.mic} size={15} />
                                        </span>
                                        <audio
                                          controls
                                          src={message.attachment_url}
                                          className="ch-audio-player"
                                        />
                                      </div>
                                    ) : message.msg_type === "image" ? (
                                      <img
                                        src={message.attachment_url}
                                        alt="attachment"
                                        className="ch-msg-img"
                                      />
                                    ) : (
                                      <div className="ch-msg-text">{message.content}</div>
                                    )}
                                    <div className="ch-msg-time">
                                      {message.timestamp}
                                      {message.isMe && <span className="ch-check">✓✓</span>}
                                    </div>
                                  </div>
                                </div>
                              </React.Fragment>
                            );
                          })}
                          <div ref={messagesEndRef} />
                        </>
                      )}
                    </div>

                    {selectedFile && (
                      <div className="ch-file-bar">
                        <div className="ch-file-info">
                          <span className="ch-file-icon">
                            <Icon path={icons.file} size={14} />
                          </span>
                          <span className="ch-file-name">{selectedFile.name}</span>
                          <span className="ch-file-size">
                            ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                          </span>
                        </div>
                        <button
                          onClick={removeSelectedFile}
                          className="ch-file-remove"
                          aria-label="Remove file"
                        >
                          ×
                        </button>
                      </div>
                    )}

                    {isRecording && (
                      <div className="ch-recording">
                        <div className="ch-recording-left">
                          <span className="ch-recording-dot" />
                          <strong>Recording voice message…</strong>
                        </div>
                        <button
                          type="button"
                          onClick={stopRecording}
                          className="ch-stop-btn"
                        >
                          Stop
                        </button>
                      </div>
                    )}

                    <form onSubmit={sendMessage} className="ch-input-area">
                      <div className="ch-attach-wrap">
                        <button
                          type="button"
                          onClick={() => setShowAttachMenu(!showAttachMenu)}
                          className="ch-attach-btn"
                          title="Attachments"
                        >
                          <Icon path={icons.paperclip} size={18} />
                        </button>
                        {showAttachMenu && (
                          <div className="ch-attach-menu">
                            <button
                              type="button"
                              onClick={() => photoInputRef.current?.click()}
                              className="ch-attach-item"
                            >
                              <span className="ch-attach-item-icon">
                                <Icon path={icons.image} size={14} />
                              </span>
                              <span>Photo & Video</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => documentInputRef.current?.click()}
                              className="ch-attach-item"
                            >
                              <span className="ch-attach-item-icon">
                                <Icon path={icons.file} size={14} />
                              </span>
                              <span>Document</span>
                            </button>
                            <button
                              type="button"
                              onClick={startRecording}
                              className="ch-attach-item"
                            >
                              <span className="ch-attach-item-icon">
                                <Icon path={icons.mic} size={14} />
                              </span>
                              <span>Voice Message</span>
                            </button>
                          </div>
                        )}
                        <input
                          ref={photoInputRef}
                          type="file"
                          accept="image/*,video/*"
                          className="ch-hidden-input"
                          onChange={handleFileSelect}
                        />
                        <input
                          ref={documentInputRef}
                          type="file"
                          accept=".pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,.zip"
                          className="ch-hidden-input"
                          onChange={handleFileSelect}
                        />
                      </div>
                      <input
                        type="text"
                        value={newMessage}
                        onChange={(event) => setNewMessage(event.target.value)}
                        onKeyDown={handleInputKeyDown}
                        placeholder="Type a message…"
                        className="ch-message-input"
                      />
                      <button
                        type="submit"
                        disabled={!newMessage.trim()}
                        className="ch-send-btn"
                        style={{ opacity: newMessage.trim() ? 1 : 0.5 }}
                      >
                        <Icon path={icons.send} size={14} />
                        Send
                      </button>
                    </form>
                  </>
                )}
              </>
            )}

            {contextMenu && (
              <div
                onClick={(event) => event.stopPropagation()}
                className="ch-context"
                style={{
                  top: Math.min(contextMenu.y, window.innerHeight - 120),
                  left: Math.min(contextMenu.x, window.innerWidth - 200),
                }}
              >
                {contextMenu.isMe && (
                  <>
                    <button
                      onClick={() => deleteMessage(false)}
                      className="ch-context-item"
                    >
                      <Icon path={icons.trash} size={13} />
                      Delete for Me
                    </button>
                    <button
                      onClick={() => deleteMessage(true)}
                      className="ch-context-item danger"
                    >
                      <Icon path={icons.trash} size={13} />
                      Delete for Everyone
                    </button>
                  </>
                )}
              </div>
            )}
          </main>
        </div>
      </div>
    </>
  );
};

export default Chat;