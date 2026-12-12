"""LLM chains for the Writer and Critic stages.

Search and scraping are plain deterministic functions in tools.py, so only the
two stages that need language reasoning use the LLM.
"""

from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_groq import ChatGroq

from config import require_env

MODEL_NAME = "openai/gpt-oss-120b"

writer_prompt = ChatPromptTemplate.from_messages(
    [
        ("system","You are an expert research writer. Write clear, structured and insightful reports."),
        ("human","""Write a detailed research report on the topic below

         Topic:{topic}

         Research Gathered:{research}

         Structure the report as :
         -Introduction
         -Key findings (minimum 3 well-explained points)
         -Conclusion
         -Sources (list all URLs found in the research)

         Be detailed , factual and professional.
         """)
    ]
)

critic_prompt = ChatPromptTemplate.from_messages(
    [
        ("system","You are a sharp and constructive research critic. Be honest and specific."),
        ("human","""Review the research report below and evaluate it strictly

         Report : {report}

         Respond in the exact format:

         Score : X/10

         Strength:
         - ...
         - ...

         Areas to Improve:
         - ...
         - ...

         One line verdict:
         ...

         """)
    ]
)


def _build_llm() -> ChatGroq:
    # Built on demand (not at import) so a missing key gives a clear error.
    require_env("GROQ_API_KEY")
    return ChatGroq(model=MODEL_NAME, temperature=0)


def build_writer_chain():
    return writer_prompt | _build_llm() | StrOutputParser()


def build_critic_chain():
    return critic_prompt | _build_llm() | StrOutputParser()
