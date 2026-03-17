-- CreateTable
CREATE TABLE "chat_read_cursors" (
    "user_id" INTEGER NOT NULL,
    "chat_room_id" INTEGER NOT NULL,
    "last_read_message_id" INTEGER,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "chat_read_cursors_pkey" PRIMARY KEY ("user_id","chat_room_id")
);

-- AddForeignKey
ALTER TABLE "chat_read_cursors" ADD CONSTRAINT "chat_read_cursors_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_read_cursors" ADD CONSTRAINT "chat_read_cursors_chat_room_id_fkey" FOREIGN KEY ("chat_room_id") REFERENCES "ChatRoom"("id") ON DELETE CASCADE ON UPDATE CASCADE;
