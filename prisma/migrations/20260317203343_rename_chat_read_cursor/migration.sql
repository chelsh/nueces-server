-- AlterTable
ALTER TABLE "chat_read_cursor" RENAME CONSTRAINT "chat_read_cursors_pkey" TO "chat_read_cursor_pkey";

-- RenameForeignKey
ALTER TABLE "chat_read_cursor" RENAME CONSTRAINT "chat_read_cursors_chat_room_id_fkey" TO "chat_read_cursor_chat_room_id_fkey";

-- RenameForeignKey
ALTER TABLE "chat_read_cursor" RENAME CONSTRAINT "chat_read_cursors_user_id_fkey" TO "chat_read_cursor_user_id_fkey";
