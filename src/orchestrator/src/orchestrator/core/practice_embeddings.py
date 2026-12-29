"""The practice embedding model: texts that share words are close. It needs no key and no download.

A real one knows that "holiday" and "leave" mean nearly the same. This one only counts words, which is enough to
try knowledge bases and to test them.
"""
import math
import re
from zlib import crc32

from langchain_core.embeddings import Embeddings

SIZE = 512
# Words that say nothing about what a text is about
COMMON = set("a an and are as at be by can do does for from has have how i in is it its of on or that the this to was "
             "were what when where which who will with you your search find look".split())


class PracticeEmbeddings(Embeddings):
    def embed_query(self, text: str) -> list[float]:
        vector = [0.0] * SIZE
        vector[0] = 0.01  # a text without words still needs a direction
        for word in re.findall(r"\w+", text.lower()):
            if word not in COMMON:
                # The start of a longer word counts too, so that "excavated" finds "excavations"
                for part in {word, word[:5]}:
                    vector[crc32(part.encode()) % SIZE] += 1.0
        length = math.sqrt(sum(value * value for value in vector))
        return [value / length for value in vector]

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self.embed_query(text) for text in texts]
