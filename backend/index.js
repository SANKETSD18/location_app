
import http from "http";
import { Server } from "socket.io";

const server = http.createServer();
const io = new Server(server);

io.on("connection", socket => {

    socket.on("join", role => {
      socket.role = role;
      console.log(`${role} connected`);
    });

  socket.on("location-update", data => {
    console.log(`Location update from ${socket.role}:`, data);
    socket.broadcast.emit("receive-location", data);
  });

  socket.on("logout", () => {
    console.log(`${socket.role} disconnected`);
    socket.disconnect();
  });
});

server.listen(4000, () => console.log("Socket running on 4000"));
