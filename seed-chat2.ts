import { Pool } from 'pg';

const DATABASE_URL =
  'postgresql://neondb_owner:npg_6Vd9NqKEPQmk@ep-sweet-rice-aizccvat-pooler.c-4.us-east-1.aws.neon.tech/neondb?sslmode=require';

const pool = new Pool({ connectionString: DATABASE_URL });

async function seed() {
  const client = await pool.connect();
  try {
    const users: Record<string, number> = {};
    for (const name of ['pink_dolphin', 'black_shark']) {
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

    const dolphin = users['pink_dolphin'];
    const shark = users['black_shark'];
    console.log('Users:', { dolphin, shark });

    const roomRes = await client.query(
      `INSERT INTO "ChatRoom" (created_at, updated_at) VALUES (NOW(), NOW()) RETURNING id`,
    );
    const roomId = roomRes.rows[0].id;

    await client.query(
      `INSERT INTO "_ChatRoomToUser" ("A", "B") VALUES ($1, $2), ($1, $3)`,
      [roomId, dolphin, shark],
    );

    console.log('Chat room created:', roomId);

    const messages = [
      { from: shark, text: 'Hey, saw your jelly about the sunday morning coffee', minsAgo: 180 },
      { from: shark, text: 'That was so relatable', minsAgo: 179 },
      { from: dolphin, text: 'Haha thanks! Do you like coffee too?', minsAgo: 175 },
      { from: shark, text: 'Like is an understatement. I basically run on it', minsAgo: 173 },
      { from: dolphin, text: 'Lol same. What do you usually get?', minsAgo: 170 },
      { from: shark, text: 'Iced americano all year round. Even in winter', minsAgo: 168 },
      { from: dolphin, text: 'No way me too!! Everyone thinks im crazy', minsAgo: 165 },
      { from: shark, text: 'We are the chosen ones', minsAgo: 163 },
      { from: dolphin, text: 'Hahaha', minsAgo: 162 },
      { from: shark, text: 'Do you have a favorite cafe?', minsAgo: 158 },
      { from: dolphin, text: 'Theres this tiny place near my apartment called Brew & Co', minsAgo: 155 },
      { from: dolphin, text: 'Best beans in town honestly', minsAgo: 154 },
      { from: shark, text: 'Oh I think I know that place! Is it the one with the plants everywhere?', minsAgo: 150 },
      { from: dolphin, text: 'YES thats the one!', minsAgo: 148 },
      { from: shark, text: 'No way I go there all the time', minsAgo: 146 },
      { from: dolphin, text: 'We probably walked past each other and never knew lol', minsAgo: 143 },
      { from: shark, text: 'That is kinda wild to think about', minsAgo: 140 },
      { from: shark, text: 'We should grab coffee there sometime', minsAgo: 138 },
      { from: dolphin, text: 'Id love that! When are you free?', minsAgo: 135 },
      { from: shark, text: 'How about this Saturday afternoon?', minsAgo: 132 },
      { from: dolphin, text: 'Perfect! 2pm?', minsAgo: 130 },
      { from: shark, text: 'Its a date then', minsAgo: 128 },
      { from: dolphin, text: 'See you there!', minsAgo: 126 },
    ];

    for (const m of messages) {
      const createdAt = new Date(Date.now() - m.minsAgo * 60 * 1000);
      await client.query(
        `INSERT INTO "ChatMessage" (content, user_id, chat_room_id, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $4)`,
        [m.text, m.from, roomId, createdAt],
      );
    }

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
