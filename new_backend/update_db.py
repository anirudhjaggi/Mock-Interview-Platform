import asyncio
from config import supabase

async def update():
    print("Updating 'Aarav' to 'Chinmay'...")
    supabase.table("interviews").update({"agent_name": "Chinmay", "voice": "Chinmay-English-Indian"}).eq("agent_name", "Aarav").execute()
    print("Updating 'Alex' to 'Chinmay'...")
    supabase.table("interviews").update({"agent_name": "Chinmay", "voice": "Chinmay-English-Indian"}).eq("agent_name", "Alex").execute()
    print("Update complete!")

asyncio.run(update())
