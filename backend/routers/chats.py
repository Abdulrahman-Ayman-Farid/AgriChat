from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.auth import get_current_user
from backend.database import get_db
from backend.models import Chat, Message, User
from backend.schemas import (
    ChatCreate,
    ChatResponse,
    ChatWithMessages,
    MessageCreate,
    MessageResponse,
)

chats_router = APIRouter(prefix="/api/chats", tags=["chats"])


def generate_plant_advice(user_message: str) -> str:
    text = user_message.lower()
    if "drought" in text or "dry" in text:
        return (
            "During drought conditions, focus on water conservation: mulch heavily "
            "around plants to retain soil moisture and water deeply but infrequently "
            "to encourage deep root growth. Consider drought-tolerant crop varieties "
            "and drip irrigation to make every drop count."
        )
    if "flood" in text or "water" in text:
        return (
            "Excess water can be as harmful as too little. Improve drainage by "
            "creating raised beds, tilling in organic matter, and digging channels "
            "to move standing water away from root zones. Watch for yellowing leaves, "
            "a sign of waterlogged roots."
        )
    if "soil" in text or "moisture" in text:
        return (
            "Healthy crops start with healthy soil. Test your soil's pH and nutrient "
            "levels before each planting season, and check moisture a few centimeters "
            "below the surface rather than judging by the top layer. Amend based on "
            "the results with compost or the specific nutrients that are lacking."
        )
    if "pest" in text or "insect" in text:
        return (
            "Start with organic pest control before reaching for chemicals: encourage "
            "beneficial insects like ladybugs, use neem oil or insecticidal soap, and "
            "remove affected leaves promptly. Row covers can protect young plants "
            "while still letting light and water through."
        )
    return (
        "Hello! I'm your agricultural assistant. Ask me about watering, soil health, "
        "pests, or protecting your crops from drought and flood, and I'll share "
        "practical advice for your farm or garden."
    )


@chats_router.get("", response_model=list[ChatResponse])
def list_chats(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
) -> list[Chat]:
    return (
        db.query(Chat)
        .filter(Chat.user_id == current_user.id)
        .order_by(Chat.created_at.desc())
        .all()
    )


@chats_router.post("", response_model=ChatResponse, status_code=status.HTTP_201_CREATED)
def create_chat(
    payload: ChatCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Chat:
    chat = Chat(user_id=current_user.id, title=payload.title)
    db.add(chat)
    db.commit()
    db.refresh(chat)
    return chat


def _get_owned_chat(chat_id: int, db: Session, current_user: User) -> Chat:
    chat = db.query(Chat).filter(Chat.id == chat_id).first()
    if chat is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat not found")
    if chat.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your chat")
    return chat


@chats_router.get("/{chat_id}", response_model=ChatWithMessages)
def get_chat(
    chat_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Chat:
    chat = _get_owned_chat(chat_id, db, current_user)
    chat.messages = (
        db.query(Message)
        .filter(Message.chat_id == chat.id)
        .order_by(Message.created_at.asc())
        .all()
    )
    return chat


@chats_router.post(
    "/{chat_id}/messages", response_model=list[MessageResponse]
)
def create_message(
    chat_id: int,
    payload: MessageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Message]:
    chat = _get_owned_chat(chat_id, db, current_user)
    user_message = Message(chat_id=chat.id, role="user", content=payload.content)
    db.add(user_message)
    db.flush()
    advice = generate_plant_advice(payload.content)
    assistant_message = Message(chat_id=chat.id, role="assistant", content=advice)
    db.add(assistant_message)
    db.commit()
    db.refresh(user_message)
    db.refresh(assistant_message)
    return [user_message, assistant_message]


@chats_router.delete("/{chat_id}")
def delete_chat(
    chat_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    chat = _get_owned_chat(chat_id, db, current_user)
    db.query(Message).filter(Message.chat_id == chat.id).delete()
    db.delete(chat)
    db.commit()
    return {"detail": "Chat deleted"}
