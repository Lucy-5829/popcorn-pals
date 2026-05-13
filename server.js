import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";

const app = express();
const server = createServer(app);
const io = new Server(server);

app.use(express.static("public"));

//room members list in oject
const roomMembers = {};

io.on("connection", (socket)=>{
    //connection accomplished message
    console.log("User connected: ", socket.id);

    //disconnecting message
    socket.on("disconnect", ()=>{
        const roomCode = socket.roomCode;

        //removing memeber from room list after disconnecting
        if(roomCode && roomMembers[roomCode]){
            delete roomMembers[roomCode][socket.id];
            socket.to(roomCode).emit("room-members", {
                    members: Object.values(roomMembers[roomCode])
                });
            if (Object.keys(roomMembers[roomCode]).length === 0) {
              delete roomMembers[roomCode];
            }
        }

        console.log("User disconnected:", socket.id);
    });

    //joining room
    socket.on("join-room", ({name, roomCode})=>{

        //handling user error from server
        if(!name || !roomCode){
            console.log("error in either name or roomcode");
            return;
        }
        //if already in a room, leave the old room first
        if(socket.roomCode){
            const oldName = socket.name;
            const oldRoomCode = socket.roomCode;
            socket.leave(oldRoomCode);
            if (roomMembers[oldRoomCode]) {
                delete roomMembers[oldRoomCode][socket.id];

                socket.to(oldRoomCode).emit("room-members", {
                    members: Object.values(roomMembers[oldRoomCode])
                });

                if (Object.keys(roomMembers[oldRoomCode]).length === 0) {
                    delete roomMembers[oldRoomCode];
                }
            }



            console.log(`${oldName} left ${oldRoomCode}`);
            socket.to(oldRoomCode).emit("user-left", {
            message: `${oldName} left the room`
        });
        }

        //join in between the movie
        const socketRoomMembers = io.sockets.adapter.rooms.get(roomCode);
        let oldestMemberSocketId = null;

        //if there are members in room
        if(socketRoomMembers){
            //select olderst member socket.id
            for (const oldestMember of socketRoomMembers) {
                oldestMemberSocketId = oldestMember;
                break;
            }
        }

        //join member in the room
        socket.join(roomCode);
        //storing socket data
        socket.name = name;
        socket.roomCode = roomCode;
        console.log(name, "joined room", roomCode);

        //adding new member to the room member list
            //add the room if no room exist with this code
            if(!roomMembers[roomCode]){
                roomMembers[roomCode] = {};
            }
            //adding member
            roomMembers[roomCode][socket.id] = name;
        //emmiting room member list to appropriate room members
        io.to(roomCode).emit("room-members", {
            members: Object.values(roomMembers[roomCode])
        });






        //request to update video-state of new member
        if(oldestMemberSocketId){
            io.to(oldestMemberSocketId).emit("request-video-state", {
                //to broadcast to new member the video state we are sending its socket.id
                newMemberSocketId: socket.id
            });
        }

        //emmiting join message to socket
        socket.emit("room-joined",{
            message: `You joined room ${roomCode}`
        });

        //emitting joing messsage to room
        socket.to(roomCode).emit("user-joined", {
            message: `${name} joined the room`
        });
    })

    //leaving room
    socket.on("leave-room", ()=>{
        const name = socket.name;
        const roomCode = socket.roomCode;
        if(!roomCode)
        {
            console.log("Not in any room");
            return;
        }
        socket.leave(roomCode);

        //deleting member from roomMebers list
        if(roomMembers[roomCode]){
            delete roomMembers[roomCode][socket.id];
            //sending the updated room list
            io.to(roomCode).emit("room-members", {
                members: Object.values(roomMembers[roomCode])
            });
            //deleting room if the room is empty now from roomMembers list
            if(Object.keys(roomMembers[roomCode]).length === 0){
                delete roomMembers[roomCode];
            }
        }


        console.log("you left");
        socket.emit("room-left", {
            message: `You left room ${roomCode}`
        });



        socket.to(roomCode).emit("user-left", {
            message: `${name} left the room`
        });

        //emptying custom socket.data
        socket.name = null;
        socket.roomCode = null;
    })


    //receiving message and broadcasting it to the designated room
    socket.on("chat-message", ({message})=>{
        const name = socket.name;
        const roomCode = socket.roomCode;

        if(!roomCode){
            return;
        }

        if(!message){
            return;
        }

        //emitting to the room
        io.to(roomCode).emit("chat-message", {
            name: name,
            message: message 
        });
    });

    //sending play and current time to room members
    socket.on("video-play", ({currentTime})=>{
        const roomCode = socket.roomCode;

        if(!roomCode){
            return;
        }
        socket.to(roomCode).emit("video-play",{
            currentTime
        });
    });

    //sending pause and current time to room members
    socket.on("video-pause", ({currentTime})=>{
        const roomCode = socket.roomCode;

        if(!roomCode){
            return;
        }
        socket.to(roomCode).emit("video-pause",{
            currentTime
        });
    });

    //sending seeked and current time to room members
    socket.on("video-seeked", ({currentTime})=>{
        const roomCode = socket.roomCode;
        if(!roomCode){
            return;
        }
        socket.to(roomCode).emit("video-seeked", {
            currentTime
        });
    })

    //updating video-state of new member
        socket.on("video-state-response", ({newMemberSocketId, currentTime, isPlaying})=>{
    //broadcasting video-state to new member
    io.to(newMemberSocketId).emit("video-state", {
        currentTime,
        isPlaying
    });
    });



});

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});