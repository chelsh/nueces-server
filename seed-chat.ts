import { Pool } from 'pg';

const DATABASE_URL =
  'postgresql://neondb_owner:npg_6Vd9NqKEPQmk@ep-sweet-rice-aizccvat-pooler.c-4.us-east-1.aws.neon.tech/neondb?sslmode=require';

const pool = new Pool({ connectionString: DATABASE_URL });

async function seed() {
  const client = await pool.connect();
  try {
    // Find or create users
    const users: Record<string, number> = {};
    for (const name of ['yellow_bear', 'pink_dolphin']) {
      const existing = await client.query(
        'SELECT id FROM "User" WHERE username = $1',
        [name],
      );
      if (existing.rows.length > 0) {
        users[name] = existing.rows[0].id;
      } else {
        const res = await client.query(
          'INSERT INTO "User" (username, email_verified, created_at, updated_at) VALUES ($1, false, NOW(), NOW()) RETURNING id',
          [name],
        );
        users[name] = res.rows[0].id;
      }
    }

    const bear = users['yellow_bear'];
    const dolphin = users['pink_dolphin'];
    console.log('Users:', { bear, dolphin });

    // Create chat room
    const roomRes = await client.query(
      `INSERT INTO "ChatRoom" (created_at, updated_at) VALUES (NOW(), NOW()) RETURNING id`,
    );
    const roomId = roomRes.rows[0].id;

    // Connect users to chat room
    await client.query(
      `INSERT INTO "_ChatRoomToUser" ("A", "B") VALUES ($1, $2), ($1, $3)`,
      [roomId, bear, dolphin],
    );

    console.log('Chat room created:', roomId);

    // Messages - simulate a natural conversation over 2 hours
    const messages = [
      { from: bear, text: 'Hey! Did you see that jelly about the backpacking trip?', minsAgo: 120 },
      { from: dolphin, text: 'Yes!! I got so excited reading it', minsAgo: 118 },
      { from: dolphin, text: 'Makes me wanna plan a trip too', minsAgo: 117 },
      { from: bear, text: 'Same honestly. Where would you go?', minsAgo: 115 },
      { from: dolphin, text: 'Hmm maybe Japan? I always wanted to see the cherry blossoms', minsAgo: 112 },
      { from: bear, text: "Oh that sounds amazing. I've been dreaming about Iceland", minsAgo: 110 },
      { from: dolphin, text: 'Iceland!! The northern lights right?', minsAgo: 108 },
      { from: bear, text: 'Yes! And the hot springs', minsAgo: 107 },
      { from: bear, text: 'Imagine sitting in a hot spring watching the aurora', minsAgo: 106 },
      { from: dolphin, text: "Ok now I'm jealous of a trip that hasn't even happened lol", minsAgo: 104 },
      { from: bear, text: 'Haha right? Maybe we should actually plan something', minsAgo: 100 },
      { from: dolphin, text: 'Wait are you serious?', minsAgo: 98 },
      { from: bear, text: "Why not! Life's too short", minsAgo: 95 },
      { from: dolphin, text: "You know what, you're right", minsAgo: 93 },
      { from: dolphin, text: "Let's do it. Japan or Iceland, either works for me", minsAgo: 92 },
      { from: bear, text: "Let's figure out the dates this weekend!", minsAgo: 88 },
      { from: dolphin, text: "Deal! I'm so excited now", minsAgo: 85 },
      { from: bear, text: 'This is gonna be the best trip ever', minsAgo: 83 },
      { from: dolphin, text: "Can't wait!!", minsAgo: 80 },
    ];

    for (const m of messages) {
      const createdAt = new Date(Date.now() - m.minsAgo * 60 * 1000);
      await client.query(
        `INSERT INTO "ChatMessage" (content, user_id, chat_room_id, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $4)`,
        [m.text, m.from, roomId, createdAt],
      );
    }

    // Update chat room updatedAt
    await client.query(
      `UPDATE "ChatRoom" SET updated_at = NOW() WHERE id = $1`,
      [roomId],
    );

    console.log('Messages created:', messages.length);
    console.log('Done!');
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch(console.error);
