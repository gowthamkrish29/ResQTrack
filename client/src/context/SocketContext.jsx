import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [lastOverdueAlert, setLastOverdueAlert] = useState(null);
  const [socketTick, setSocketTick] = useState(0);

  useEffect(() => {
    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
    const newSocket = io(socketUrl, {
      transports: ['websocket', 'polling'],
    });

    setSocket(newSocket);

    const bumpTick = () => setSocketTick((t) => t + 1);

    newSocket.on('connect', () => {
      console.log('[Socket] Connected to ResQTrack server:', newSocket.id);
    });

    newSocket.on('vehicle:entered', (data) => {
      bumpTick();
      addNotification({
        id: `${Date.now()}-${Math.random()}`,
        type: 'info',
        title: 'Vehicle Registered',
        message: data.message || 'New vehicle entry logged at checkpoint.',
        time: new Date().toLocaleTimeString(),
      });
    });

    newSocket.on('checkpoint:scanned', (data) => {
      bumpTick();
      addNotification({
        id: `${Date.now()}-${Math.random()}`,
        type: 'info',
        title: `Checkpoint Scan (${data.scanType})`,
        message: data.message,
        time: new Date().toLocaleTimeString(),
      });
    });

    newSocket.on('alert:overdue', (data) => {
      bumpTick();
      setLastOverdueAlert(data);
      addNotification({
        id: `${Date.now()}-${Math.random()}`,
        type: 'danger',
        title: 'Overdue Return Alert',
        message:
          data.message ||
          `Vehicle ${data.alert?.vehicle?.registrationNumber || ''} missed its expected return time.`,
        time: new Date().toLocaleTimeString(),
      });
    });

    newSocket.on('alert:gps-disconnected', (data) => {
      bumpTick();
      addNotification({
        id: `${Date.now()}-${Math.random()}`,
        type: 'warning',
        title: 'GPS Disconnection Alert',
        message: data.message || 'Driver GPS updates stopped.',
        time: new Date().toLocaleTimeString(),
      });
    });

    newSocket.on('gps:reconnected', (data) => {
      bumpTick();
      addNotification({
        id: `${Date.now()}-${Math.random()}`,
        type: 'info',
        title: 'GPS Reconnected',
        message: data.message || 'Driver GPS signal resumed.',
        time: new Date().toLocaleTimeString(),
      });
    });

    newSocket.on('alert:new', (data) => {
      bumpTick();
      addNotification({
        id: `${Date.now()}-${Math.random()}`,
        type: 'warning',
        title: 'Verification Alert',
        message: data.message,
        time: new Date().toLocaleTimeString(),
      });
    });

    newSocket.on('alert:updated', (data) => {
      bumpTick();
      addNotification({
        id: `${Date.now()}-${Math.random()}`,
        type: 'info',
        title: 'Alert Updated',
        message: data.message,
        time: new Date().toLocaleTimeString(),
      });
    });

    newSocket.on('case:new', (data) => {
      bumpTick();
      addNotification({
        id: `${Date.now()}-${Math.random()}`,
        type: 'emergency',
        title: 'Emergency Case Assigned',
        message: data.message,
        time: new Date().toLocaleTimeString(),
      });
    });

    newSocket.on('case:updated', (data) => {
      bumpTick();
      addNotification({
        id: `${Date.now()}-${Math.random()}`,
        type: 'info',
        title: 'Rescue Case Progress',
        message: data.message,
        time: new Date().toLocaleTimeString(),
      });
    });

    newSocket.on('gps:update', () => {
      bumpTick();
    });

    newSocket.on('gps:rescue-update', () => {
      bumpTick();
    });

    return () => {
      newSocket.disconnect();
    };
  }, []);

  const addNotification = (item) => {
    setNotifications((prev) => [item, ...prev.slice(0, 19)]);
  };

  const dismissNotification = (id) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const clearAllNotifications = () => {
    setNotifications([]);
  };

  return (
    <SocketContext.Provider
      value={{
        socket,
        notifications,
        lastOverdueAlert,
        socketTick,
        dismissNotification,
        clearAllNotifications,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
