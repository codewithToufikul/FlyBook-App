import { io, Socket } from 'socket.io-client';
import { BASE_URL } from './api';

class SocketService {
  private socket: Socket | null = null;

  connect() {
    if (this.socket?.connected) return;

    this.socket = io(BASE_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnectionAttempts: 10,
    });

    this.socket.on('connect', () => {
      console.log('📡 Socket.io connected to server:', BASE_URL);
    });

    this.socket.on('disconnect', (reason) => {
      console.log('🔌 Socket.io disconnected:', reason);
    });

    this.socket.on('connect_error', (err) => {
      console.error('❌ Socket.io connection error:', err.message);
    });
  }

  joinChannel(channelId: string) {
    if (!this.socket) this.connect();
    this.socket?.emit('joinChannel', channelId);
  }

  leaveChannel(channelId: string) {
    this.socket?.emit('leaveChannel', channelId);
  }

  onNewChannelMessage(callback: (message: any) => void) {
    this.socket?.on('channel:new_message', callback);
  }

  offNewChannelMessage() {
    this.socket?.off('channel:new_message');
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }
}

export default new SocketService();
