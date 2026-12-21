import Room from "../models/room.model.js";
import User from "../models/user.model.js";

const directCalls = new Map(); // callId -> { callerId, calleeId }
const groupCalls = new Map(); // callId -> { roomId, roomName, participants: Map<userId, { user }> }
const userCalls = new Map(); // userId -> callId (direct or group)

const toId = (value) => String(value);

const publicUser = (user) =>
    user && {
        _id: user._id,
        fullName: user.fullName,
        profilePic: user.profilePic,
        email: user.email,
    };

const cleanupDirectCall = (callId) => {
    const call = directCalls.get(callId);
    if (!call) return;
    directCalls.delete(callId);
    userCalls.delete(toId(call.callerId));
    userCalls.delete(toId(call.calleeId));
};

const leaveGroupCall = (socket, callId, notify = true) => {
    const call = groupCalls.get(callId);
    const userId = socket.userId && toId(socket.userId);
    if (!call || !userId || !call.participants.has(userId)) return;

    call.participants.delete(userId);
    userCalls.delete(userId);
    socket.leave(`call:${callId}`);

    if (notify) {
        socket.to(`call:${callId}`).emit("groupCall:peer-left", { callId, userId });
    }
    if (call.participants.size === 0) {
        groupCalls.delete(callId);
    }
};

export const registerCallHandlers = (io) => {
    io.on("connection", (socket) => {
        // ---------- Direct (1:1) calls ----------

        socket.on("call:initiate", ({ callId, calleeId, callType, caller }) => {
            const callerId = socket.userId && toId(socket.userId);
            if (!callerId || !callId || !calleeId) return;
            if (userCalls.has(callerId) || userCalls.has(toId(calleeId))) {
                socket.emit("call:busy", { callId });
                return;
            }

            directCalls.set(callId, { callerId, calleeId: toId(calleeId) });
            userCalls.set(callerId, callId);
            userCalls.set(toId(calleeId), callId);

            io.to(toId(calleeId)).emit("call:incoming", {
                callId,
                callType: callType || "video",
                from: caller || { _id: callerId },
            });
        });

        socket.on("call:accept", ({ callId, callerId }) => {
            const call = directCalls.get(callId);
            if (!call || toId(call.callerId) !== toId(callerId)) return;
            if (toId(call.calleeId) !== toId(socket.userId)) return;
            io.to(toId(call.callerId)).emit("call:accepted", { callId });
        });

        socket.on("call:reject", ({ callId, callerId, reason }) => {
            const call = directCalls.get(callId);
            if (!call || toId(call.callerId) !== toId(callerId)) return;
            const peerId = toId(call.callerId) === toId(socket.userId) ? call.calleeId : call.callerId;
            io.to(toId(peerId)).emit("call:rejected", { callId, reason, by: socket.userId });
            cleanupDirectCall(callId);
        });

        socket.on("call:cancel", ({ callId }) => {
            const call = directCalls.get(callId);
            if (!call || toId(call.callerId) !== toId(socket.userId)) return;
            io.to(toId(call.calleeId)).emit("call:cancelled", { callId });
            cleanupDirectCall(callId);
        });

        socket.on("call:end", ({ callId }) => {
            const call = directCalls.get(callId);
            if (!call) return;
            const isParticipant =
                toId(call.callerId) === toId(socket.userId) ||
                toId(call.calleeId) === toId(socket.userId);
            if (!isParticipant) return;
            const peerId = toId(call.callerId) === toId(socket.userId) ? call.calleeId : call.callerId;
            io.to(toId(peerId)).emit("call:ended", { callId });
            cleanupDirectCall(callId);
        });

        socket.on("call:signal", ({ to, callId, type, sdp, candidate }) => {
            const call = directCalls.get(callId);
            const userId = socket.userId && toId(socket.userId);
            if (!call || !userId || !to) return;
            const isParticipant = toId(call.callerId) === userId || toId(call.calleeId) === userId;
            if (!isParticipant || toId(to) === userId) return;
            io.to(toId(to)).emit("call:signal", {
                from: userId,
                callId,
                type,
                sdp,
                candidate,
            });
        });

        // ---------- Group calls (mesh WebRTC over a call room) ----------

        socket.on("groupCall:start", async ({ roomId, callType, caller }) => {
            const userId = socket.userId && toId(socket.userId);
            if (!userId || !roomId) return;
            if (userCalls.has(userId)) {
                socket.emit("groupCall:busy", {});
                return;
            }

            try {
                const room = await Room.findById(roomId).lean();
                if (!room) {
                    socket.emit("groupCall:error", { message: "Room not found" });
                    return;
                }
                const memberIds = room.members.map(toId);
                if (!memberIds.includes(userId)) {
                    socket.emit("groupCall:error", { message: "You are not a member of this room" });
                    return;
                }

                const users = await User.find({ _id: { $in: room.members } })
                    .select("fullName profilePic email")
                    .lean();
                const userMap = new Map(users.map((u) => [toId(u._id), u]));

                const callId = `gcall_${Date.now()}_${userId}`;
                const participants = new Map();
                participants.set(userId, { user: userMap.get(userId) || caller });

                groupCalls.set(callId, {
                    roomId: toId(roomId),
                    roomName: room.name,
                    participants,
                });
                userCalls.set(userId, callId);
                socket.join(`call:${callId}`);

                socket.emit("groupCall:started", {
                    callId,
                    callType: callType || "video",
                    room: { _id: toId(roomId), name: room.name },
                });

                memberIds.forEach((memberId) => {
                    if (memberId === userId) return;
                    io.to(memberId).emit("groupCall:incoming", {
                        callId,
                        callType: callType || "video",
                        room: { _id: toId(roomId), name: room.name },
                        from: publicUser(userMap.get(userId)) || caller,
                        participants: users
                            .filter((u) => toId(u._id) !== userId)
                            .map(publicUser),
                    });
                });
            } catch (error) {
                console.log("groupCall:start error:", error.message);
                socket.emit("groupCall:error", { message: "Could not start call" });
            }
        });

        socket.on("groupCall:join", async ({ callId }) => {
            const userId = socket.userId && toId(socket.userId);
            const call = groupCalls.get(callId);
            if (!userId || !call || call.participants.has(userId)) return;
            if (userCalls.has(userId)) {
                socket.emit("groupCall:error", { message: "You are already in a call" });
                return;
            }

            try {
                const room = await Room.findById(call.roomId).lean();
                if (!room || !room.members.map(toId).includes(userId)) {
                    socket.emit("groupCall:error", { message: "You are not a member of this room" });
                    return;
                }

                const me = await User.findById(userId).select("fullName profilePic email").lean();
                if (!me) return;

                call.participants.set(userId, { user: me });
                userCalls.set(userId, callId);
                socket.join(`call:${callId}`);

                const peers = [...call.participants.entries()]
                    .filter(([id]) => id !== userId)
                    .map(([id, participant]) => ({
                        userId: id,
                        user: publicUser(participant.user),
                    }));

                socket.emit("groupCall:joined", { callId, peers });
                socket.to(`call:${callId}`).emit("groupCall:peer-joined", {
                    callId,
                    userId,
                    user: publicUser(me),
                });
            } catch (error) {
                console.log("groupCall:join error:", error.message);
                socket.emit("groupCall:error", { message: "Could not join call" });
            }
        });

        socket.on("groupCall:signal", ({ callId, to, type, sdp, candidate }) => {
            const call = groupCalls.get(callId);
            const userId = socket.userId && toId(socket.userId);
            if (!call || !userId || !call.participants.has(userId) || !to) return;
            socket.to(`call:${callId}`).emit("groupCall:signal", {
                from: userId,
                to: toId(to),
                callId,
                type,
                sdp,
                candidate,
            });
        });

        socket.on("groupCall:leave", ({ callId }) => {
            leaveGroupCall(socket, callId, true);
        });

        // ---------- Disconnect cleanup ----------

        socket.on("disconnect", () => {
            const userId = socket.userId && toId(socket.userId);
            if (!userId) return;

            const callId = userCalls.get(userId);
            const directCall = callId && directCalls.get(callId);
            if (directCall) {
                const peerId =
                    toId(directCall.callerId) === userId ? directCall.calleeId : directCall.callerId;
                io.to(toId(peerId)).emit("call:ended", { callId, reason: "disconnected" });
                cleanupDirectCall(callId);
            }

            for (const groupCallId of [...groupCalls.keys()]) {
                const call = groupCalls.get(groupCallId);
                if (call && call.participants.has(userId)) {
                    leaveGroupCall(socket, groupCallId, true);
                }
            }
        });
    });
};
