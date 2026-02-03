import React, { useState, useEffect, useRef } from "react";
import {
  Box,
  Card,
  Typography,
  Stack,
  Slider,
  useTheme,
  alpha,
  IconButton,
  Tooltip,
  Snackbar,
  Alert,
  Button,
  Link,
} from "@mui/material";
import {
  Camera,
  TextFields,
  Circle,
  AccessTime,
  Person,
  PhoneAndroid,
  FontDownload,
  Refresh,
  Upload,
  ContentCopy,
} from "@mui/icons-material";
import { Sun, Moon } from "lucide-react";

import io from "socket.io-client";
import headerc4i4logo from "../assets/images/C4i4Logo.png";
import c4i4logo from "../assets/images/c4i4-Logo-02.png";

import { motion } from "framer-motion";

const TextOCR = ({ toggleTheme, mode }) => {
  const theme = useTheme();
  const [imageUrl, setImageUrl] = useState("");
  const [ocrText, setOcrText] = useState("");
  const [connectionStatus, setConnectionStatus] = useState("checking");
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [workerName, setWorkerName] = useState("Plant Inspector");
  const [fontSize, setFontSize] = useState(0.95);
  const [notification, setNotification] = useState({
    open: false,
    message: "",
    severity: "info",
  });
  const lastUpdateRef = useRef(new Date());
  const socketRef = useRef(null);

  // ── Socket.IO ─────────────────────────────────────────────
  useEffect(() => {
    const socketUrl = "http://localhost:5000";
    console.log("🔌 Initializing Socket.IO connection via proxy:", socketUrl);

    socketRef.current = io(socketUrl, {
      transports: ["polling", "websocket"],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
      forceNew: true,
      autoConnect: true,
      path: "/socket.io",
    });

    socketRef.current.io.on("reconnect_attempt", () =>
      console.log("🔄 Attempting to reconnect..."),
    );
    socketRef.current.io.on("reconnect", () =>
      console.log("✅ Reconnected successfully!"),
    );
    socketRef.current.io.on("reconnect_error", (e) =>
      console.error("❌ Reconnection error:", e),
    );
    socketRef.current.io.on("reconnect_failed", () =>
      console.error("❌ Reconnection failed"),
    );
    socketRef.current.io.on("error", (e) =>
      console.error("❌ Socket.IO error:", e),
    );

    socketRef.current.on("connect", () => {
      console.log(
        "✅ Connected | ID:",
        socketRef.current.id,
        "| Transport:",
        socketRef.current.io.engine.transport.name,
      );
      setConnectionStatus("connected");
      setNotification({
        open: true,
        message: "Connected to OCR service",
        severity: "success",
      });
    });

    socketRef.current.on("disconnect", (reason) => {
      console.log("❌ Disconnected:", reason);
      setConnectionStatus("disconnected");
      setNotification({
        open: true,
        message: "Disconnected: " + reason,
        severity: "warning",
      });
    });

    socketRef.current.on("connection_response", (data) =>
      console.log("📡 Connection response:", data),
    );

    socketRef.current.on("connect_error", (error) => {
      console.error("❌ Connect error:", error.message);
      setConnectionStatus("disconnected");
      setNotification({
        open: true,
        message: "Connection error: " + error.message,
        severity: "error",
      });
    });

    socketRef.current.on("update_text", (data) => {
      console.log("📝 OCR text data:", data);
      const textContent = data?.text || (typeof data === "string" ? data : "");
      if (textContent.trim() !== "") {
        setOcrText(textContent);
        setNotification({
          open: true,
          message: "OCR text received",
          severity: "info",
        });
      } else {
        setOcrText(
          "No text detected - The image may not contain readable text",
        );
        setNotification({
          open: true,
          message: "No text detected in image",
          severity: "warning",
        });
      }
      setConnectionStatus("connected");
      setLastUpdate(new Date());
      lastUpdateRef.current = new Date();
    });

    socketRef.current.on("update_image", (data) => {
      console.log("🖼️ Image data:", data);
      let url = data?.image_url || data?.image || "";
      if (url && !url.startsWith("http")) url = "http://127.0.0.1:5000" + url;
      console.log("✅ Image URL:", url);
      setImageUrl(url);
      setWorkerName(data?.worker?.name || "Plant Inspector");
      setNotification({
        open: true,
        message: "New inspection image received",
        severity: "success",
      });
      setConnectionStatus("connected");
      setLastUpdate(new Date());
    });

    return () => {
      console.log("🔌 Cleaning up Socket.IO");
      socketRef.current?.disconnect();
    };
  }, []);

  // ── Connection monitor ────────────────────────────────────
  useEffect(() => {
    const tickInterval = setInterval(() => setLastUpdate(new Date()), 1000);
    const statusInterval = setInterval(() => {
      const diff = Date.now() - lastUpdateRef.current;
      if (diff > 30000) setConnectionStatus("disconnected");
      else if (diff > 10000) setConnectionStatus("warning");
    }, 5000);
    return () => {
      clearInterval(tickInterval);
      clearInterval(statusInterval);
    };
  }, []);

  // ── Helpers ───────────────────────────────────────────────
  const getStatusColor = (s) =>
    ({
      connected: theme.palette.success.main,
      warning: theme.palette.warning.main,
      disconnected: theme.palette.error.main,
      checking: theme.palette.info.main,
    })[s] || theme.palette.success.main;

  const getStatusText = (s) =>
    ({
      connected: "Connected",
      warning: "Unstable",
      disconnected: "Disconnected",
      checking: "Connecting...",
    })[s] || "Connected";

  const testConnection = async () => {
    try {
      const res = await fetch("/ocr/test");
      const data = await res.json();
      console.log("✅ Test response:", data);
      setNotification({
        open: true,
        message: "Test successful!",
        severity: "success",
      });
    } catch (e) {
      console.error("❌ Test error:", e);
      setNotification({
        open: true,
        message: "Test failed: " + e.message,
        severity: "error",
      });
    }
  };

  const reconnect = () => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      setTimeout(() => socketRef.current.connect(), 500);
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(ocrText);
      setNotification({
        open: true,
        message: "OCR text copied to clipboard!",
        severity: "success",
      });
    } catch {
      setNotification({
        open: true,
        message: "Failed to copy text",
        severity: "error",
      });
    }
  };

  // ── Styles ────────────────────────────────────────────────
  const glass = {
    background: alpha(theme.palette.background.paper, 0.8),
    backdropFilter: "blur(10px)",
    border: "1px solid " + alpha(theme.palette.divider, 0.15),
    borderRadius: "16px",
    boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
  };

  // ── Render ────────────────────────────────────────────────
  return (
    <Box
      sx={{
        bgcolor: "background.default",
        color: "text.primary",
        height: "100vh",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        p: { xs: 2, md: 3 },
        boxSizing: "border-box",
      }}
    >
      {/* ─── HEADER ─── */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            position: "relative",
            mb: 0.5,
          }}
        >
          <Typography
            variant="h4"
            sx={{
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.2em",
              fontFamily: "'Oswald', sans-serif",
              background:
                "linear-gradient(90deg, " +
                theme.palette.primary.light +
                " 0%, " +
                theme.palette.primary.main +
                " 50%, " +
                theme.palette.secondary.main +
                " 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            Quality Inspection Monitor
          </Typography>

          <Box
            sx={{
              position: "absolute",
              right: 0,
              display: "flex",
              alignItems: "center",
              gap: 1.5,
            }}
          >
            <Box
              component="img"
              src={headerc4i4logo}
              alt="C4I4 Logo"
              sx={{ height: 36, width: "auto" }}
            />
            <IconButton
              onClick={toggleTheme}
              size="small"
              sx={{
                bgcolor: "background.paper",
                color: "text.primary",
                boxShadow: 2,
                transition: "all 0.3s ease",
                "&:hover": {
                  bgcolor: alpha(theme.palette.primary.main, 0.08),
                  transform: "rotate(180deg)",
                },
              }}
            >
              {mode === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </IconButton>
          </Box>
        </Box>
      </motion.div>

      <Typography
        variant="body2"
        sx={{
          color: alpha(theme.palette.text.primary, 0.7),
          fontWeight: 500,
          textAlign: "center",
          mb: 1,
        }}
      >
        Real-time Plant Quality Control Dashboard
      </Typography>

      {/* ─── STATUS BAR ─── */}
      <Card
        sx={{
          ...glass,
          p: 1.5,
          mb: 1.5,
          width: "100%",
          boxSizing: "border-box",
          flexShrink: 0,
        }}
      >
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1}
          justifyContent="space-between"
          alignItems="center"
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <Circle
              sx={{
                fontSize: "12px",
                color: getStatusColor(connectionStatus),
                animation:
                  connectionStatus === "disconnected"
                    ? "fastPulse 1s infinite"
                    : "pulse 2s infinite",
              }}
            />
            <PhoneAndroid sx={{ fontSize: "1rem" }} />
            <Typography variant="body2" fontWeight={500}>
              OCR Service: {getStatusText(connectionStatus)}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center">
            <AccessTime sx={{ fontSize: "1rem" }} />
            <Typography variant="body2" fontWeight={500}>
              Last Update: {lastUpdate.toLocaleTimeString()}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center">
            <Person sx={{ fontSize: "1rem" }} />
            <Typography variant="body2" fontWeight={500}>
              Worker: {workerName}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1}>
            {/* <Tooltip title="Test backend connection">
              <Button
                size="small"
                variant="outlined"
                onClick={testConnection}
                startIcon={<Upload />}
              >
                Test
              </Button>
            </Tooltip> */}
            <Tooltip title="Reconnect to server">
              <IconButton onClick={reconnect} size="small">
                <Refresh />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>
      </Card>

      {/* ─── TWO CARDS — pure flexbox row, each card flex:1 ─── */}
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "row",
          gap: { xs: 2, md: 2.5 },
          width: "100%",
          boxSizing: "border-box",
        }}
      >
        {/* ── LEFT: Live Inspection Feed ── */}
        <Card
          sx={{
            ...glass,
            flex: "1 1 0%" /* flex-basis 0 so both cards are exactly equal width */,
            minWidth: 0,
            minHeight: 0,
            p: 2.5,
            display: "flex",
            flexDirection: "column",
            transition: "all 0.3s ease",
            "&:hover": {
              transform: "translateY(-2px)",
              boxShadow: "0 12px 24px rgba(0,0,0,0.12)",
            },
          }}
        >
          <Stack
            direction="row"
            spacing={1.5}
            alignItems="center"
            sx={{
              mb: 2,
              pb: 1.5,
              borderBottom: "1px solid " + theme.palette.divider,
              flexShrink: 0,
            }}
          >
            <Camera
              sx={{ fontSize: "1.2rem", color: theme.palette.primary.main }}
            />
            <Typography variant="h6" fontWeight={600} fontSize="1.1rem">
              Live Inspection Feed
            </Typography>
          </Stack>

          <Box
            sx={{
              flex: 1,
              minHeight: 0,
              borderRadius: "12px",
              border:
                "2px solid " +
                (imageUrl ? theme.palette.success.main : theme.palette.divider),
              bgcolor: imageUrl
                ? alpha(theme.palette.success.main, 0.05)
                : alpha(theme.palette.grey[500], 0.05),
              p: 2,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
            }}
          >
            {imageUrl ? (
              <Box
                component="img"
                src={imageUrl}
                alt="Quality Inspection"
                sx={{
                  maxWidth: "100%",
                  maxHeight: "100%",
                  objectFit: "contain",
                  borderRadius: "10px",
                  boxShadow: "0 8px 25px rgba(0,0,0,0.3)",
                  transition: "transform 0.3s ease",
                  "&:hover": { transform: "scale(1.02)" },
                }}
              />
            ) : (
              <Stack spacing={2} alignItems="center" textAlign="center">
                <PhoneAndroid sx={{ fontSize: "2.5rem", opacity: 0.3 }} />
                <Typography variant="h6" fontWeight={500} fontSize="1rem">
                  Waiting for Android Device
                </Typography>
                <Typography variant="body2" opacity={0.6} fontSize="0.9rem">
                  Quality inspection images will appear here
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    mt: 1.5,
                    px: 1.5,
                    py: 0.75,
                    bgcolor: alpha(theme.palette.info.main, 0.08),
                    borderRadius: 1,
                    fontSize: "0.75rem",
                  }}
                >
                  Server: {window.location.origin} (Proxied to Flask)
                </Typography>
              </Stack>
            )}
          </Box>
        </Card>

        {/* ── RIGHT: OCR Analysis Results ── */}
        <Card
          sx={{
            ...glass,
            flex: "1 1 0%",
            minWidth: 0,
            minHeight: 0,
            p: 2.5,
            display: "flex",
            flexDirection: "column",
            transition: "all 0.3s ease",
            "&:hover": {
              transform: "translateY(-2px)",
              boxShadow: "0 12px 24px rgba(0,0,0,0.12)",
            },
          }}
        >
          <Stack
            direction="row"
            spacing={1.5}
            alignItems="center"
            justifyContent="space-between"
            sx={{
              mb: 2,
              pb: 1.5,
              borderBottom: "1px solid " + theme.palette.divider,
              flexShrink: 0,
            }}
          >
            <Stack direction="row" spacing={1.5} alignItems="center">
              <TextFields
                sx={{ fontSize: "1.2rem", color: theme.palette.primary.main }}
              />
              <Typography variant="h6" fontWeight={600} fontSize="1.1rem">
                OCR Analysis Results
              </Typography>
            </Stack>
            <Tooltip title="Copy OCR text">
              <span>
                <IconButton
                  onClick={handleCopyText}
                  disabled={
                    !ocrText ||
                    ocrText ===
                      "No text detected - The image may not contain readable text"
                  }
                  size="small"
                  sx={{
                    color: theme.palette.primary.main,
                    "&:hover": {
                      bgcolor: alpha(theme.palette.primary.main, 0.1),
                    },
                    "&:disabled": { color: theme.palette.action.disabled },
                  }}
                >
                  <ContentCopy fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          </Stack>

          {/* toolbar */}
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              px: 2,
              py: 1.5,
              mb: 1.5,
              borderRadius: "8px",
              flexShrink: 0,
              bgcolor: alpha(theme.palette.background.default, 0.5),
              border: "1px solid " + theme.palette.divider,
            }}
          >
            <Stack direction="row" spacing={1} alignItems="center">
              <Circle
                sx={{
                  fontSize: "10px",
                  color: getStatusColor(connectionStatus),
                }}
              />
              <Typography variant="body2" fontSize="0.9rem">
                OCR Engine
              </Typography>
            </Stack>
            <Stack direction="row" spacing={1} alignItems="center">
              <FontDownload sx={{ fontSize: "0.9rem" }} />
              <Typography variant="caption" fontSize="0.8rem">
                Font
              </Typography>
              <Slider
                value={fontSize}
                onChange={(_, v) => setFontSize(v)}
                min={0.7}
                max={2}
                step={0.1}
                sx={{ width: 70 }}
              />
              <Typography
                variant="caption"
                fontSize="0.8rem"
                sx={{ minWidth: "35px" }}
              >
                {Math.round(fontSize * 100)}%
              </Typography>
            </Stack>
          </Box>

          {/* OCR content */}
          <Box
            sx={{
              flex: 1,
              minHeight: 0,
              p: 2,
              overflow: "auto",
              borderRadius: "8px",
              border: "1px solid " + theme.palette.divider,
              bgcolor: alpha(theme.palette.background.default, 0.5),
            }}
          >
            {ocrText ? (
              <Typography
                component="pre"
                sx={{
                  fontSize: fontSize + "rem",
                  lineHeight: 1.6,
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  fontFamily: "monospace",
                  m: 0,
                }}
              >
                {ocrText}
              </Typography>
            ) : (
              <Stack
                height="100%"
                alignItems="center"
                justifyContent="center"
                spacing={1.5}
                opacity={0.6}
              >
                <FontDownload sx={{ fontSize: "2rem" }} />
                <Typography fontWeight={600} fontSize="0.95rem">
                  Waiting for text extraction…
                </Typography>
                <Typography variant="caption" fontSize="0.8rem">
                  OCR results will appear here
                </Typography>
              </Stack>
            )}
          </Box>
        </Card>
      </Box>

      {/* ─── SNACKBAR ─── */}
      <Snackbar
        open={notification.open}
        autoHideDuration={4000}
        onClose={() => setNotification((n) => ({ ...n, open: false }))}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <Alert
          onClose={() => setNotification((n) => ({ ...n, open: false }))}
          severity={notification.severity}
          variant="filled"
        >
          {notification.message}
        </Alert>
      </Snackbar>

      <style>{`
        @keyframes pulse     { 0%,100%{ opacity:1; transform:scale(1) } 50%{ opacity:0.5; transform:scale(1.1) } }
        @keyframes fastPulse { 0%,100%{ opacity:1; transform:scale(1) } 50%{ opacity:0.3; transform:scale(1.2) } }
      `}</style>

      {/* Footer */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.3 }}
        style={{marginTop:5}}
      >
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          justifyContent="center"
          alignItems="center"
        >
          <motion.div
            transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
          >
            <img
              src={c4i4logo} // or imported image
              alt="Shield"
              width={25}
              height={25}
            />
          </motion.div>

          <Typography
            variant="body2"
            sx={{
              color: "text.secondary",
              fontWeight: 500,
              letterSpacing: 1,
            }}
          >
            © 2026{" "}
            <Link
              href="https://c4i4.org/"
              target="_blank"
              rel="noopener noreferrer"
              underline="hover"
              color="primary"
            >
              C4i4 Lab{" "}
            </Link>
            Vision Lab 
          </Typography>
        </Stack>
      </motion.div>
    </Box>
  );
};

export default TextOCR;
