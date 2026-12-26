Campus Club Events
A small app for the Handshake mission "Database Design: Schemas, Keys and Relationships in Supabase".

- index.html, styles.css   The page (from the mission's starter files)
- app.js                   Buttons, forms and the Database Inspector (starter file, small wording changes)
- db.js                    Reads and writes the Supabase database
- config.js                Project URL and publishable key (meant to be public)
- schema.sql               The three tables, their keys and their rules

Rules kept by the database:
- One sign-up per student per event, ignoring capital letters in the email
- A club with events, or an event with sign-ups, cannot be deleted
- Club names are unique, ignoring capital letters
- Every field must be filled in

Row Level Security is off because the mission asks for it, so anyone can change this data.
Everything here is made up. Never store real people's details in it.

Built with help from an AI assistant.
