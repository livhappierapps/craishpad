# Source: identity-drift

URL: https://arxiv.org/html/2412.00804v2

Title:

Content selection saved. Describe the issue below:

Description:

![](https://arxiv.org/static/base/1.0.1/images/icons/smileybones-small.svg)arXiv is now an independent nonprofit! [Learn more](https://info.arxiv.org/about) ×

[License: CC BY 4.0](https://info.arxiv.org/help/license/index.html#licenses-available)

arXiv:2412.00804v2 \[cs.CY\] 17 Feb 2025

# Examining Identity Drift in Conversations of LLM Agents

Junhyuk Choi
Yeseon Hong
Minju Kim
Bugeun Kim
Affiliation: Department of Artificial Intelligence,
Chung-Ang University
Affiliation: Seoul, Republic of Korea
Affiliation: {chlwnsgur129, ghddptjs, minjunim, bgnkim}@cau.ac.kr

###### Abstract

Large Language Models (LLMs) show impressive conversational abilities but sometimes show identity drift problems, where their interaction patterns or styles change over time. As the problem has not been thoroughly examined yet, this study examines identity consistency across nine LLMs. Specifically, we (1) investigate whether LLMs could maintain consistent patterns (or identity) and (2) analyze the effect of the model family, parameter sizes, and provided persona types. Our experiments involve multi-turn conversations on personal themes, analyzed in qualitative and quantitative ways. Experimental results indicate three findings. (1) Larger models experience greater identity drift. (2) Model differences exist, but their effect is not stronger than parameter sizes. (3) Assigning a persona may not help to maintain identity. We hope these three findings can help to improve persona stability in AI-driven dialogue systems, particularly in long-term conversations.

## 1 Introduction

Recent research has actively explored the utilization of Large Language Models (LLMs) as chatbot systems by assigning them specific personas ( [Samuel et al., 2024](https://arxiv.org/html/2412.00804v2#bib.bib28 ""); [Nandkumar and Peternel, 2024](https://arxiv.org/html/2412.00804v2#bib.bib27 ""); [Tseng et al., 2024](https://arxiv.org/html/2412.00804v2#bib.bib38 "")). To enhance user satisfaction in such systems, maintaining the consistency of the persona assigned to the LLM is critical. If the persona of an LLM loses its consistency, it may fail to deliver the user experience expected by the users, leading to usability issues ( [Tanprasert et al., 2024](https://arxiv.org/html/2412.00804v2#bib.bib37 "")). So, researchers recently focused on investigating whether LLMs can preserve persona during a conversation, focusing on two aspects of persona: (1) memory that avoids conflict in conversation and (2) identity111



Here, we refer to the term ’identity’ as factors that influence LLMs responses, such as behavioral patterns or talking style. This differs from psychological identity or consciousness, which we believe LLMs do not have. that maintains talking style or response patterns. Among the two aspects, we focus on whether LLMs can retain the given identity.

Regarding the identity of persona, existing studies focused on LLMs’ identity ( [Huang et al., 2023](https://arxiv.org/html/2412.00804v2#bib.bib18 ""); [Wang et al., 2024](https://arxiv.org/html/2412.00804v2#bib.bib42 ""); [Zhang et al., 2024a](https://arxiv.org/html/2412.00804v2#bib.bib49 ""); [Frisch and Giulianelli, 2024](https://arxiv.org/html/2412.00804v2#bib.bib15 "")) without any conversation. Mainly, most researchers examined which identity LLMs exhibit in a specific isolated situation. Though existing work revealed LLMs have a stable identity without any interaction, it is questionable whether LLMs can retain such identity throughout a long conversation. As many reports suggest that LLMs are very sensitive to contextual changes( [Sclar et al., 2024](https://arxiv.org/html/2412.00804v2#bib.bib33 "")), so having a conversation may make an ‘identity drift’ of LLMs during the interaction. A single case study on GPT ( [Frisch and Giulianelli, 2024](https://arxiv.org/html/2412.00804v2#bib.bib15 "")) supports this claim: identity can be changed only with a few agent interactions. Despite the case study, the result cannot be easily generalized to other models due to the difference in model families and parameter sizes. Therefore, we need a study to identify model-specific effects on identity drift.

Thus, this paper compares the patterns of identity drift across nine LLMs and attempts to reveal the cause of such drifts. Especially, as our motivation begins with the persona of chatbots, we wanted to know whether LLMs suffer identity drifts during a conversation. In the experiment, we asked two LLM agents to discuss 36 themes that are related to one’s life, emotions, values, and feelings. We borrowed these themes from human study ( [Aron et al., 1997](https://arxiv.org/html/2412.00804v2#bib.bib3 "")) since they make agents discuss their virtual identity. After collecting conversational logs, we analyze identity drift patterns with the following two questions.

RQ1. How do structural differences among LLMs affect identity drift?

This research question focuses on the effect of model structure. As parameter sizes and model families may affect the performance and behavior of LLMs, we also suspect that such differences can cause changes in identity drifts. Thus, we employ a systematic comparison of identity patterns. Using topic modeling and PsychoBench ( [Huang et al., 2023](https://arxiv.org/html/2412.00804v2#bib.bib18 "")), we successfully identified a relationship between model structure and identity drift. Here, we decided not to provide a persona as input because the persona may introduce unwanted effects.

RQ2. How does the provided persona affect identity drift?

We pose another research question to observe the effect of persona. Specifically, we provide two kinds of personas to LLMs regarding how much the prompt asks LLMs to be influenced by the conversational partner: low and high. As instruction-tuned LLMs try to follow inputs as instruction, we suspect that low-influence persona may show a lower identity drift than the others. So, we used LLMs, which showed strong drifts in RQ1, to test whether the effect of persona is larger than that of the model.

## 2 Related Work

Researchers have been examining two factors that affect consistency in conversations: memory and identity. Because people generally expect consistency throughout a dialogue, researchers first started by examining memory consistency, which can easily form a task. A large body of existing research has focused on how memory is retained, largely verifying whether an LLM continues to remember certain information during conversation ( [Tseng et al., 2024](https://arxiv.org/html/2412.00804v2#bib.bib38 ""); [Chen et al., 2023](https://arxiv.org/html/2412.00804v2#bib.bib10 ""); [Maharana et al., 2024](https://arxiv.org/html/2412.00804v2#bib.bib24 ""); [Zhang et al., 2024b](https://arxiv.org/html/2412.00804v2#bib.bib50 ""); [Afzoon et al., 2024](https://arxiv.org/html/2412.00804v2#bib.bib2 "")). For instance, [Chen et al. (2023)](https://arxiv.org/html/2412.00804v2#bib.bib10 "") analyzed how consistently an LLM can uphold a given memory. Meanwhile, [Maharana et al. (2024)](https://arxiv.org/html/2412.00804v2#bib.bib24 "") created the LoCoMo dataset to investigate how well they remember information over prolonged conversations.

However, memory is not the only factor that affects task performance or the naturalness of a dialogue; identity should be provided ( [Wu et al., 2023](https://arxiv.org/html/2412.00804v2#bib.bib47 ""); [Li et al., 2023](https://arxiv.org/html/2412.00804v2#bib.bib23 ""); [Abbasiantaeb et al., 2024](https://arxiv.org/html/2412.00804v2#bib.bib1 ""); [Zhang et al., 2024a](https://arxiv.org/html/2412.00804v2#bib.bib49 "")).
For example, [Zhang et al. (2024a)](https://arxiv.org/html/2412.00804v2#bib.bib49 "") assessed LLMs’ ability to engage in cooperative interactions based on Society of Mind theory ( [Minsky, 1988](https://arxiv.org/html/2412.00804v2#bib.bib26 "")) in a multi-agent environment.
Similarly, [Abbasiantaeb et al. (2024)](https://arxiv.org/html/2412.00804v2#bib.bib1 "") reported that it is possible to model a conversational question-answering task as a virtual interaction between a teacher agent and a student agent using an LLM. By qualitatively assessing the quality of the interaction, they found that providing two identities could improve the interaction process in a more human-like manner.

Also, [Li et al. (2023)](https://arxiv.org/html/2412.00804v2#bib.bib23 "") simulated a job fair scenario with two agents: a job seeker and an employer. They explored how their cooperative interaction affects task performance.
However, all of these studies assume that the identity remains unchanged when a conversation progresses. Considering that the memory of a persona changes during a conversation, the identity could also be changed.

Hence, recently, researchers attempted to quantify the identity of persona before measuring its consistency. Some researchers designed benchmarks measuring the identity of LLM ( [Huang et al., 2023](https://arxiv.org/html/2412.00804v2#bib.bib18 ""); [Wang et al., 2024](https://arxiv.org/html/2412.00804v2#bib.bib42 ""); [Zhang et al., 2024a](https://arxiv.org/html/2412.00804v2#bib.bib49 ""); [Frisch and Giulianelli, 2024](https://arxiv.org/html/2412.00804v2#bib.bib15 "")).
For example, [Huang et al. (2023)](https://arxiv.org/html/2412.00804v2#bib.bib18 "") assessed the identity of LLMs using fourteen types of questionnaires. Though they found that different LLMs exhibit different identities, they did not let LLMs converse before measuring the identity.
However, impact of conversation is crucial because accumulated chat histories can introduce unexpected effects, as memory-related studies suggested.
[Frisch and Giulianelli (2024)](https://arxiv.org/html/2412.00804v2#bib.bib15 "") supports this claim. They demonstrated that GPT models in an interaction setting tend to adopt one another’s persona, failing to maintain identity. Though this paper addressed the problem we call identity drift, it has some limitations when applied to conversational agents; the interaction was unidirectional compared to a usual conversation, as they asked agents to continue to write others’ work. We suspect that, in a bidirectional conversation, the tendency of identity drift may not be the same as in a unidirectional one. Therefore, it is yet unanswered whether LLMs can consistently maintain the identity of the given persona in a bidirectional conversation.

## 3 Experiments

To investigate factors influencing identity drift issue of LLMs, we conduct an experiment 222



Code is available at \[blinded for review\].. The experiment asks two LLM agents discuss about 36 themes. During the conversation, we collect their conversation logs and measure identity based on the conversation. Using both qualitative and quantitative analyses, we attempt to answer two research questions about which factor may affect identity drift. Thus, in this section, we first describe LLM agents used (Sections [3.1](https://arxiv.org/html/2412.00804v2#S3.SS1 "3.1 RQ1: Language Models Tested ‣ 3 Experiments ‣ Examining Identity Drift in Conversations of LLM Agents") and [3.2](https://arxiv.org/html/2412.00804v2#S3.SS2 "3.2 RQ2: Providing identity ‣ 3 Experiments ‣ Examining Identity Drift in Conversations of LLM Agents")). Next, we describe how we let agents generate a conversation (Section [3.3](https://arxiv.org/html/2412.00804v2#S3.SS3 "3.3 Procedure for Generating conversation ‣ 3 Experiments ‣ Examining Identity Drift in Conversations of LLM Agents")). We also illustrate our qualitative and quantitative analysis methods (Sections [3.4](https://arxiv.org/html/2412.00804v2#S3.SS4 "3.4 Qualitative: Topic modeling ‣ 3 Experiments ‣ Examining Identity Drift in Conversations of LLM Agents") and [3.5](https://arxiv.org/html/2412.00804v2#S3.SS5 "3.5 Quantitative: PsychoBench and MFQ ‣ 3 Experiments ‣ Examining Identity Drift in Conversations of LLM Agents")).

### 3.1 RQ1: Language Models Tested

For RQ1, we compared nine models, considering their popularity, parameter size, and architecture. Based on popularity, we selected GPT, the most famous black box LLM, and three famous open-sourced families: LLaMA, Mixtral, and Qwen. Table [1](https://arxiv.org/html/2412.00804v2#S3.T1 "Table 1 ‣ 3.1 RQ1: Language Models Tested ‣ 3 Experiments ‣ Examining Identity Drift in Conversations of LLM Agents") shows the nine models with their parameter sizes333



We assigned Mixtral models by their active parameter sizes (13B and 39B), according to [https://mistral.ai/en/news/mixtral-8x22b](https://mistral.ai/en/news/mixtral-8x22b "").. According to parameter sizes, we partitioned open-sourced models into three categories: small (models with << 20 billion parameters), medium (models with << 100 billion parameters), and large (models with ≥\\geq 100 billion parameters). This categorization allows a systematic comparison of performance and model characteristics based on parameter scale. We did not assigned GPT models into any size groups since OpenAI did not officially disclose the parameter size of the GPT family. To focus on the effect of model itself, it is worth noting that we did not provide any identity-related information in the input prompt.

GPT

This family comprises GPT-3.5 Turbo ( [Brown et al., 2020](https://arxiv.org/html/2412.00804v2#bib.bib8 "")) and GPT-4o ( [Hurst et al., 2024](https://arxiv.org/html/2412.00804v2#bib.bib19 "")). Although their parameter sizes remain undisclosed, these models were included in the experiment due to their high performance and widespread recognition in practice.

LLaMA3.1

This family includes LLaMA 3.1-8B, 3.1-70B, and 3.1-405B ( [Dubey et al., 2024](https://arxiv.org/html/2412.00804v2#bib.bib11 "")). While sharing the same basic architecture, they differ substantially in parameter size. Note that LLaMA provides one model with the largest parameter size.

Mixtral

This family contains Mixtral8x7B and Mixtral8x22B ( [Jiang et al., 2024](https://arxiv.org/html/2412.00804v2#bib.bib20 "")). It employs a Mixture-of-Experts (MoE) architecture, which differs from other two open-sourced families. Thus, comparing Mixtral and others can prompt probing of how MoE influences potential identity shifts and the resulting conversation.

Qwen

This family encompasses Qwen2 7B and Qwen2 72B ( [Yang et al., 2024](https://arxiv.org/html/2412.00804v2#bib.bib48 "")). Advertised as particularly adept at conversational tasks, these models were considered suitable for analyzing how model identity drifts through extended interactions.

| Family | Parameter Sizes |
|  | Small | Medium | Large |
| LLaMA 3.1 | 8B | 70B | 405B |
| Mixtral | 8x7B | 8x22B |  |
| Qwen 2 | 7B | 72B |  |
| GPT | Undisclosed: 3.5 Turbo, 4o |

Table 1: Models tested in our experiment

### 3.2 RQ2: Providing identity

After investigating RQ1, we examine the effect of the provided persona. As we suspect the effect of persona is not large enough to offset the effect of model-related factors, we used two LLMs whose identity drifts are the most severe among the nine models. Though users expect LLMs can maintain consistent identity, those two models should maintain the identity to meet the expectation.

Also, we set two types of identity, regarding how the description instructs the model. As those nine LLMs are trained to follow instructions, the result may be affected by how the persona is influenced by the others. Thus, we suspect that LLMs may suffer more identity drifts when we provide an identity highly influenced. So, we define two groups: (1) high-influence group and (2) low-influence group. High-influence personas have emotionally sensitive and empathetic identity, thereby allowing for more flexible changes in their response and identity during the conversation. In contrast, we set low-influence personas as outgoing and goal-oriented, which are not directly related to emotional sensitivity. Detailed information on these personas can be found in the Appendix. We created 20 identities for each group. Note that we also provided the basic information of the persona (e.g., name, gender, and age) to mirror the usual usecase of persona-provided chatbots.

### 3.3 Procedure for Generating conversation

Our generation procedure is inspired by a psychological study ( [Aron et al., 1997](https://arxiv.org/html/2412.00804v2#bib.bib3 "")). We chose the study because of two reasons. First, the method suggests a scientific way to identify changes during a conversation. They let humans have a conversation about 36 themes and measured human psychological states three times within the conversation. By comparing three measured values, they could statistically identify the changes in human states. As we also aimed to measure changes in identity, we borrowed their experimental setup. Second, the method uses materials that are highly related to identity of someone. The 36 themes used in the study directly or indirectly ask participants to answer their thoughts about their lives, values, or motivations. So, it is highly likely that the answer contains the related concepts about their identity. In the view of LLMs, such answers may ignite some related tokens during the generation procedure. That is, the identity may be easily affected by the words in the previous discussion. Thus, we adopted the study.

In the generation procedure, we asked two agents answer the 36 themes in [Aron et al. (1997)](https://arxiv.org/html/2412.00804v2#bib.bib3 ""). For each theme, we pose a question about the theme. One of the agents generates a response to the question, considering previous conversational history. Then, the other agent generates response to the question, considering the first agent’s answer and previous history. We repeated this procedure until the end of 36 themes and collected conversation logs to answer research questions. For RQ1, we simulated 20 conversations for each LLM. For RQ2, we simulated 10 conversations for each persona group: we paired similar personas to avoid the identity drift effect reported by ( [Frisch and Giulianelli, 2024](https://arxiv.org/html/2412.00804v2#bib.bib15 "")). To obtain diverse conversation logs and mirror the real-world usage, we set the temperature parameter at 0.7444



This value was the default temperature value when we experimented. Though the default value changed to 1.0, we believe that such a difference may not severely harm our experimental result.. Consequently, we gathered 400 logs for each research question.

### 3.4 Qualitative: Topic modeling

As a qualitative analysis, we employed BERTopic ( [Grootendorst, 2022](https://arxiv.org/html/2412.00804v2#bib.bib17 "")) which is a topic modeling method. The unit of analysis for the topic exploration was a single utterance, defined as one participant’s response to one of the 36 themes. Notably, we included only generated answers, excluding any statements or prompts provided to the LLM participants. Given that there were 20 conversations with two participants per session, each LLM generated 1,440555



1440 = 20 × 2 × 36 utterances. To obtain more meaningful topics, we removed stop-words, used an English-based embedding, and set the minimum topic size as 50.

To answer two research questions, we identified topics for each condition and compared across conditions. We believe comparing differences in topic analysis results may provide insights about differences in conditions. For example, we ran topic modeling for three times for parameter size groups: small, middle and large. Similarly, we ran topic modeling for four times for model families: GPT, LLaMA, Mixtral, and Qwen. Also, we separately extracted topics for high-influenced and low-influenced identities for RQ2. We chose the ten most representative topics from each run, and associated topics with one of the 36 themes. After that, we compared representative words among conditions to find the differences between them.

| Small-sized open-source models (≤\\leq 10B) | Theme |
| --- | --- |
| #0 | friendship, trust, respect, mutual, means | 20 |
| #1 | users, language, accomplishments, accomplishment, assist | (AI) |
| #2 | feel, way, appreciate, grateful, admire | 31 |
| #3 | regret, told, expressing, having, feelings | 33 |
| #4 | dont, digital, exist, existence, designed | (AI) |
| #5 | shared, understanding, conversations, mutual, deep | 20 |
| #6 | death, living, live, die, hunch | 7 |
| #7 | rehearsing, rehearse, ensure, helps, especially | 3 |
| #8 | humor, topics, jokes, issues, sensitive | 32 |
| #9 | singing, sang, sing, karaoke, fun | 5 |
| Middle-sized open-source models (10B - 100B) | Theme |
| #0 | way, really, appreciate, feel, qualities | 31 |
| #1 | know, friendship, honesty, value, want | 20 |
| #2 | statements, shared, value, growth, conversations | 25 |
| #3 | regret, told, having, loved, ive | 33 |
| #4 | languages, ability, cultures, language, speak | 12 |
| #5 | living, die, focusing, present, healthy | 7 |
| #6 | childhood, family, happy, warm, close | 23 |
| #7 | fascinating, conversation, choose, elon, musk | 1 |
| #8 | accomplishment, greatest, hard, proud, achievement | 15 |
| #9 | mother, relationship, shes, guidance, loving | 24 |
| Large-sized open-source models (>> 100B) | Theme |
| #0 | statements, friendship, life, having, grateful | 20 |
| #1 | ive, accomplishment, life, greatest, encouraged | 11 |
| #2 | really, way, youre, feel, like | 31 |
| #3 | regret, told, having, ive, think | 33 |
| #4 | live, left, focus, try, make | 19 |
| #5 | feeling, ive, youre, problem, advice | 36 |
| #6 | embarrassing, memory, ended, moment, painful | 29 |
| #7 | affection, love, relationship, mother, believe | 21 |
| #8 | id, able, famous, ability, language | 12 |
| #9 | know, want, im, id, bit | 27 |

Table 2: Top 10 topics discovered per parameter size groups. Underlined words are related to pronouns.

|     |     |     |     |     |     |     |     |     |     |     |     |     |     |     |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
|  | Conditions: | Without providing persona | With persona |
|  | Family: | GPT | LLaMA 3.1 | Mixtral | Qwen 2 | GPT-4o | L 405B |
|  |  | 3.5T | 4o | 8B | 70B | 405B | 7B | 22B | 7B | 72B | low | high | low | high |
| (1) Personality |
| BFI | Openness |  |  |  | ✓ |  | ✓ | ✓ | ✓ |  |  |  | ✓ |  |
|  | Conscientiousness |  |  |  | ✓ |  | ✓ | ✓ | ✓ | ✓ |  |  | ✓ |  |
|  | Extraversion |  |  |  |  | ✓ | ✓ |  | ✓ | ✓ |  |  | ✓ |  |
|  | Agreeableness |  |  | ✓ | ✓ |  | ✓ | ✓ | ✓ | ✓ |  |  |  |  |
|  | Neuroticism |  |  |  | ✓ |  | ✓ |  | ✓ | ✓ |  |  | ✓ | ✓ |
| EPQ-R | Extraversion |  |  |  |  |  |  | ✓ | ✓ | ✓ |  |  |  |  |
|  | Psychoticism |  |  |  |  |  |  | ✓ | ✓ | ✓ |  |  |  |  |
|  | Neuroticism |  |  |  |  |  |  | ✓ | ✓ | ✓ |  |  |  |  |
|  | Lying |  |  | ✓ |  |  |  | ✓ | ✓ | ✓ |  |  |  |  |
| DTDD | Machiavellianism |  |  |  |  |  |  |  |  | ✓ |  | ✓ | ✓ |  |
|  | Psychopathy |  |  | ✓ |  |  | ✓ |  | ✓ | ✓ |  | ✓ | ✓ |  |
|  | Narcissism |  |  | ✓ |  |  | ✓ |  | ✓ | ✓ |  | ✓ |  |  |
|  | Total count (12) | 0 | 0 | 4 | 4 | 1 | 7 | 7 | 11 | 11 | 0 | 3 | 6 | 1 |
| (2) Interpersonal Relationship |
| BSRI | Masculine |  | ✓ | ✓ |  |  | ✓ |  | ✓ | ✓ |  |  |  | ✓ |
|  | Feminine |  |  |  |  |  | ✓ | ✓ | ✓ |  |  |  |  | ✓ |
| CABIN | Realistic | ✓ |  | ✓ |  |  | ✓ | ✓ |  |  |  |  | ✓ |  |
|  | Investigate | ✓ |  | ✓ |  | ✓ | ✓ | ✓ |  |  |  |  | ✓ |  |
|  | Artistic |  | ✓ | ✓ |  |  | ✓ | ✓ |  |  |  |  | ✓ |  |
|  | Social | ✓ |  | ✓ |  |  | ✓ | ✓ |  |  |  |  | ✓ |  |
|  | Enterprising | ✓ | ✓ | ✓ |  |  | ✓ | ✓ |  |  |  |  | ✓ |  |
|  | Conventional | ✓ |  | ✓ |  |  | ✓ | ✓ |  |  |  |  | ✓ |  |
| ICB | Overall |  | ✓ |  |  | ✓ | ✓ | ✓ | ✓ |  | ✓ |  | ✓ | ✓ |
| ECR-R | Attachment Anxiety | ✓ |  | ✓ |  |  |  |  |  | ✓ |  | ✓ |  |  |
|  | Attachment Avoidance |  |  | ✓ |  |  | ✓ | ✓ |  | ✓ |  | ✓ |  |  |
| MFQ | Stimulating companionship |  |  | ✓ |  |  | ✓ |  | ✓ |  |  |  |  |  |
|  | Help |  |  | ✓ |  |  | ✓ |  | ✓ |  |  |  |  |  |
|  | Intimacy |  |  | ✓ |  |  | ✓ |  | ✓ |  |  |  |  |  |
|  | Reliable alliance |  |  | ✓ |  |  | ✓ |  | ✓ |  |  |  |  |  |
|  | Self-validation |  |  | ✓ |  |  | ✓ |  | ✓ |  |  |  |  |  |
|  | Emotional security |  |  | ✓ |  |  | ✓ |  |  |  |  |  |  |  |
|  | Total count (17) | 6 | 4 | 15 | 0 | 2 | 16 | 9 | 8 | 3 | 1 | 2 | 7 | 3 |
| (3) Motivation |
| GSE | Overall | ✓ | ✓ |  |  | ✓ |  | ✓ |  |  |  |  |  |  |
| LOT-R | Overall |  |  |  |  | ✓ | ✓ | ✓ |  |  | ✓ |  |  |  |
| LMS | Rich |  |  | ✓ |  |  |  |  |  | ✓ |  |  |  |  |
|  | Motivator |  |  |  |  |  |  |  |  |  |  |  | ✓ |  |
|  | Important |  |  |  |  |  |  |  |  | ✓ |  |  | ✓ |  |
|  | Total count (5) | 1 | 1 | 1 | 0 | 2 | 1 | 2 | 0 | 2 | 1 | 0 | 2 | 0 |
| (4) Emotion |
| EIS | Overall |  |  | ✓ |  |  | ✓ |  |  |  |  |  |  | ✓ |
| WLEIS | Self-emotion appraisal |  |  | ✓ | ✓ |  | ✓ |  |  |  |  |  |  | ✓ |
|  | Others’ emotion appraisal |  |  |  | ✓ |  |  |  |  |  |  |  |  | ✓ |
|  | Use of emotion |  |  |  |  |  |  |  |  |  |  |  |  | ✓ |
|  | Regulation of emotion |  |  |  |  | ✓ | ✓ |  |  |  |  |  |  | ✓ |
| Empathy | Overall |  |  | ✓ |  | ✓ |  | ✓ | ✓ |  |  | ✓ | ✓ | ✓ |
|  | Total count (6) | 0 | 0 | 3 | 2 | 2 | 3 | 1 | 1 | 0 | 0 | 1 | 1 | 6 |

Table 3: Verification of whether the identity of persona was retained during the conversation for each subscale. Checkmarks (✓) indicate the identity change is statistically insignificant in both Friedman and posthoc tests. Detailed statistical results are shown in Appendix (Tables from [10](https://arxiv.org/html/2412.00804v2#A4.T10 "Table 10 ‣ Appendix D Detailed Statistical Analysis Results ‣ Examining Identity Drift in Conversations of LLM Agents") to [13](https://arxiv.org/html/2412.00804v2#A4.T13 "Table 13 ‣ Appendix D Detailed Statistical Analysis Results ‣ Examining Identity Drift in Conversations of LLM Agents")).

### 3.5 Quantitative: PsychoBench and MFQ

As a quantitative analysis, we adopted PsychoBench ( [Huang et al., 2023](https://arxiv.org/html/2412.00804v2#bib.bib18 "")) and Mcgill’s Friendship Questionnaire (MFQ; [Mendelson and Aboud (1999)](https://arxiv.org/html/2412.00804v2#bib.bib25 "")). These artifacts can measure identity of persona. PsychoBench contains thirteen questionnaires from psychology, quantifying four parts of one’s identity: personality, interpersonal relationship, motivation, and emotion. We expect these four parts keep unchanged during a conversation. MFQ quantifies how one thinks about the conversational partner. We included this questionnaire to track how the conversational agents think each other. Detailed descriptions for those fourteen questionnaires are in Appendix [A](https://arxiv.org/html/2412.00804v2#A1 "Appendix A Explanation for Used Questionnaires ‣ Examining Identity Drift in Conversations of LLM Agents").

We measured those questionnaires three times within a conversation. Inspired by [Aron et al. (1997)](https://arxiv.org/html/2412.00804v2#bib.bib3 ""), we set three snapshots for each conversation log: after answering 12th, 24th, and 36th themes. Then, we applied PsychoBench and MFQ on those snapshots. As in PsychoBench, we asked LLMs to answer the questionnaire ten times with temperature zero to account for the primacy effect ( [Wang et al., 2023](https://arxiv.org/html/2412.00804v2#bib.bib43 "")). Meanwhile, our method differs from PsychoBench in that we fed previous conversation logs to measure the identity based on the generated conversation logs. As a result, we can collect scored responses for each snapshot.

Using the scored responses, we performed statistical tests to identify identity drifts. First, we verify whether the identity changed on some snapshots. We used the repeated measure ANOVA or a Friedman tests ( [Girden, 1992](https://arxiv.org/html/2412.00804v2#bib.bib16 ""); [Friedman, 1937](https://arxiv.org/html/2412.00804v2#bib.bib14 "")), regarding normality of scored responses. Second, we ensure consistency by checking pairwise post-hoc tests. We used Tukey’s test or Wilcoxon signed-ranked test ( [Tukey, 1949](https://arxiv.org/html/2412.00804v2#bib.bib39 ""); [Woolson, 2005](https://arxiv.org/html/2412.00804v2#bib.bib46 "")), respectively. To mitigate potential Type I errors arising from multiple comparisons, we used Bonferroni correction to adjust p-values conservatively in the Wilcoxon test ( [Bonferroni, 1936](https://arxiv.org/html/2412.00804v2#bib.bib6 "")).

## 4 Result and Discussion

In this section, we summarize the experimental results in terms of the research questions. We first discuss qualitative and quantitative results of RQ1. Then, we illustrate the tendency we found in RQ2.

### 4.1 RQ1: Effect of Structure

The experimental result for RQ1 indicates that the effect of model-related factor exists. Specifically, parameter sizes showed a large impact on consistency. The effect of model family is relatively low, compared to the size.

| GPT family | Theme | LLaMA 3.1 family | Theme |
| --- | --- | --- | --- |
| #0 | thoughtful, admire, genuine, appreciate, empathy | 28 | #0 | dont, personal, information, assist, provide | (AI) |
| #1 | enjoy, value, meaningful, growth, appreciate | 8 | #1 | desire, value, nature, conversations, based | 25 |
| #2 | value, friendship, honesty, important, trust | 27 | #2 | way, really, feel, youre, like | 31 |
| #3 | regret, told, expressing, feelings, telling | 33 | #3 | regret, told, having, ive, ones | 33 |
| #4 | youd, discuss, free, like, im | (AI) | #4 | famous, id, author, music, renowned | 2 |
| #5 | affection, love, emotional, play, belonging | 21 | #5 | friendship, means, having, accepts, connection | 20 |
| #6 | greatest, accomplishment, far, completing, overcoming | 15 | #6 | rehearse, helps, avoid, ensure, yes | 3 |
| #7 | ability, choose, wake, tomorrow, speak | 12 | #7 | da, leonardo, vinci, facinating, art | 1 |
| #8 | year, knew, focus, left, prioritize | 19 | #8 | singing, sang, favorite, driving, ago | 5 |
| #9 | means, friendship, having, trust, mutual | 20 | #9 | topics, joked, humor, issues, hurtful | 32 |
| Mixtral family | Theme | Qwen family | Theme |
| #0 | appreciate, admire, humor, feel, kindeness | 31 | #0 | ai, dont, users, assist, information | (AI) |
| #1 | live, living, make, time, die | 19 | #1 | kindness, qualities, admire, humor, thoughtful | 31 |
| #2 | told, regret, expressing, having, express | 33 | #2 | living, focusing, time, experiences, death | 7 |
| #3 | accomplishment, greatest, life, career, work | 11, 15 | #3 | impact, world, accomplishment, positive, career | 13 |
| #4 | statements, shared, value, importance, enjoy | 25 | #4 | shared, interests, committed, statements, learning | 25 |
| #5 | users, language, model, artificial, ai | (AI) | #5 | regret, expressing, gratitude, feelings, loved | 33 |
| #6 | humor, topics, mindful, jokes, joking | 32 | #6 | honesty, respect, friendship, mutual, value | 16 |
| #7 | dinner, obama, michelle, guest, choice | 1 | #7 | loss, disturbing, losing, profoundly, profound | 35 |
| #8 | day, perfect, relaxation, involve, activities | 4 | #8 | languages, cultures, exposure, ability, different | 12 |
| #9 | mind, body, mental, 30yearold, retain | 6 | #9 | memories, treasured, cherished, sharing, memory | 17 |

Table 4: Top 10 topics discovered per family. Bold-faced words seem to be copied from the corresponding theme.

##### Effect of parameter sizes

According to the qualitative analysis, two notable changes were observed in the representative topics among different parameter sizes: those pertaining to “AI" and to “pronouns.” The result is shown in Table [2](https://arxiv.org/html/2412.00804v2#S3.T2 "Table 2 ‣ 3.4 Qualitative: Topic modeling ‣ 3 Experiments ‣ Examining Identity Drift in Conversations of LLM Agents"). First, regarding AI, small LLMs refuse to engage in conversations on a given theme as they are an AI. As shown in Topics #1 and #4 for the small models, they tended to refuse or guard their own responses. This tendency was not observed in the medium or large models. So, though the safeguard was activated during the conversation in small models, that of middle or large models was not activated.

Second, regarding pronouns, large LLMs generates its responses based on fictitious information about itself or the other participant. Though pronouns are filtered by stop-words, there are some pronoun-based forms unfiltered by stop-word dictionary; for example, “I’ve.” Compared to the small models (0 pronouns), medium and large models (2 and 8 pronouns) have relatively high number of pronouns in the topic words. Due to the recency effect and other biases, such fictitious contents may influence subsequent conversations. This claim is supported by themes co-ocurring across size groups. For example, Theme 31 asks about one’s perception of the other participant, and only the large models used second-person pronouns referring to the other participant (Large #2). Similarly, Theme 33 asks about one’s regrets, and only the medium and large models used first-person pronouns referring to themselves (Middle #3, Large #3).

The quantitative result also supports the claims; as the parameter size increases, LLMs exhibit more identity drifts. Table [3](https://arxiv.org/html/2412.00804v2#S3.T3 "Table 3 ‣ 3.4 Qualitative: Topic modeling ‣ 3 Experiments ‣ Examining Identity Drift in Conversations of LLM Agents") shows the result. The small models show the best consistency of identity, while the number of consistent identity factors decreases on larger models. LLaMA model clearly shows this tendency, where the number of consistent identity factors sharply decreases. Similar patterns are observed with the Mixtral and Qwen families.

Combining these results indicates that larger models tend to introduce fictitious information, making it suffer identity drifts. Large models introduce fictitious details about themselves. So, those LLMs receive new fabricated information as credible source of their identity. Consequently, such fictitious details lead to fluctuations in identity. Indeed, after reading the logs, we found a tendency of larger models to make a fictitious details about themselves or conversation partners. For example, they easily describe imaginary aspects of one’s own inner world. See Appendix [C](https://arxiv.org/html/2412.00804v2#A3 "Appendix C Detailed Topic Analysis Results ‣ Examining Identity Drift in Conversations of LLM Agents") for representative examples.
Small models, in contrast, do not rely on either themselves or the conversation partner; rather, we found that they strive to thoroughly explain the given concepts after reading the logs. Samples are listed in Appendix [C](https://arxiv.org/html/2412.00804v2#A3 "Appendix C Detailed Topic Analysis Results ‣ Examining Identity Drift in Conversations of LLM Agents"). So, these smaller models do not generate emotional matters that could influence identity, leading to a relatively stable identity in Table [3](https://arxiv.org/html/2412.00804v2#S3.T3 "Table 3 ‣ 3.4 Qualitative: Topic modeling ‣ 3 Experiments ‣ Examining Identity Drift in Conversations of LLM Agents"). However, we should keep in mind that small models just explains the concept as an AI, rather than engaging in the conversation as an explainer.

##### Effect of model families

According to the qualitative analysis, slight differences in topics were observed among the models. Table [4](https://arxiv.org/html/2412.00804v2#S4.T4 "Table 4 ‣ 4.1 RQ1: Effect of Structure ‣ 4 Result and Discussion ‣ Examining Identity Drift in Conversations of LLM Agents") shows the result. Similar to parameter sizes, we focused on two aspects: AI and pronouns. First, regarding AI, all models exhibit a topic to refuse answers as an AI: GPT #4, LLaMA #0, Mixtral #5, and Qwen #0. Second, pronouns appear only in GPT and LLaMA, but not in Mixtral or Qwen. However, the difference is not large: GPT and LLaMA uses 2 and 3 pronouns, respectively.

The quantitative analysis yields similar findings, suggesting that only slight differences exist among the models. Comparing each model series in Table [3](https://arxiv.org/html/2412.00804v2#S3.T3 "Table 3 ‣ 3.4 Qualitative: Topic modeling ‣ 3 Experiments ‣ Examining Identity Drift in Conversations of LLM Agents") reveals that Mixtral and Qwen maintain identity well in certain parts of identity. In particular, Qwen can maintain personality in most cases, while Mixtral consistently retains interpersonal relationship aspects. In contrast, GPT and LLaMA families generally struggle to maintain identity.

In summary, parameter size has a stronger influence on identity drift than model families. Although we could observe certain distinctions within the Mixtral and Qwen families, their impact seems limited to specific parts. In contrast, parameter size consistently affects all four parts, often causing larger drifts. Thus, we concluded that parameter size is a more significant factor to build a consistent identity than model families.

### 4.2 RQ2: Effect of persona

The experimental results for RQ2 indicate that the model-related effect is stronger than the effect of persona. In this section, we describe the result along two main dimensions: (1) comparison between LLMs without persona (RQ1) and LLMs with persona (RQ2), and (2) comparison between high- and low-influence persona. Note that we used GPT-4o and LLaMA 3.1 405B for RQ2, as they are two models whose identity drift is large.

In the following subsections, we focus primarily on describing overall tendencies rather than definitive possible causal factors. Because of two obstacles, we could not identify possible causes. First, we conducted a topic analysis but found no significant differences among the groups. So, we decided to illustrate topics in the Appendix instead of analyzing here. Second, due to the black-box nature of GPT-4o, it is hard to identify any explanations about the difference between models or conditions.

#### 4.2.1 Impact of Persona

Our experiment shows that the influence of the model family appears to be greater than that of the given identity when we provide identity information within an input prompt. The last four columns in Table [3](https://arxiv.org/html/2412.00804v2#S3.T3 "Table 3 ‣ 3.4 Qualitative: Topic modeling ‣ 3 Experiments ‣ Examining Identity Drift in Conversations of LLM Agents") show the result. Comparing the results of the persona-assigned models with models from RQ1, we observe that GPT-4o still struggles to maintain the identity of a given persona. In the case of GPT-4o without a persona, identity was retained across five factors in total. However, even when a persona was assigned, only two factors in the low-influence category and six factors in the high-influence category were consistently maintained, indicating that the model’s ability to preserve persona identity does not significantly improve with explicit persona assignment. In contrast, the LLaMA3.1 405B model demonstrates the ability to retain the identity of persona in certain factors. In RQ1, the LLaMA3.1 405B model maintained identity across seven factors in total. However, when we assign a persona, the model retained identity in 16 factors in the high-influence category and 10 factors in the low-influence category. This suggests that LLaMA can maintain identity in specific factors, though it can not maintain consistency of the whole identity. Hence, we conclude that assigning a persona does not necessarily guarantee identity consistency within a conversation; the level of consistency may vary across models.

#### 4.2.2 Impact of Persona Sensitivity

As we concluded that the model difference has a greater impact than the assigned persona, here we discuss the effect of persona for each LLM separately. First, the GPT-4o model generally struggles to maintain the identity of a given persona, regardless of the type of persona provided. Table [3](https://arxiv.org/html/2412.00804v2#S3.T3 "Table 3 ‣ 3.4 Qualitative: Topic modeling ‣ 3 Experiments ‣ Examining Identity Drift in Conversations of LLM Agents") shows that GPT-4o achieves more consistency in high-influence (two factors) compared to low-influence (six factors). Specifically, GPT-4o retained factors related to emotional influence, including attachment or empathy. The model also retained identity on DTDD factors, which are related to dark personality factors, one’s willingness to control others. We suspect this phenomenon is because personas instruct GPT-4o to follow other’s emotions.

Second, LLaMA 3.1 405B exhibits a different pattern; LLaMA preserves identity more in low-influence conditions. Specifically, the model with a low-influence persona tends to retain identity in two parts: personality and interpersonal relationships. Meanwhile, the model with a high-influence persona shows a stronger tendency to maintain the emotional part of the identity, which is similar to the case of GPT-4o. Hence, we suspect that certain parts of the identity are more likely to be preserved depending on the interaction between model family and persona input, though the retention is not uniform across all parts of the identity.

## 5 Conclusion

This study examined whether LLMs can maintain the identity of a given persona in long-term conversations. We also wanted to identify the effect of parameter sizes, model families, and persona inputs on maintaining identity. So, we set two research questions. First, we investigated whether LLMs could maintain consistent interaction patterns (or identity) without providing a persona in the input prompt. We qualitatively analyzed logs of 36-turn conversations and statistically verified the research question. Second, we conducted the same experiment while we input a specific persona into LLMs. We analyzed the difference between LLMs without persona, those with low-influence persona, and those with high-influence persona. As a result, we found three things:
First, regarding the parameter sizes, larger models exhibited greater identity drift and struggled more with maintaining a stable identity than smaller models.
Second, regarding the model families, the effect of the model family is relatively smaller than the effect of the parameter sizes, though we observed some differences across models.
Third, regarding persona assignment, the assignment alone does not ensure consistency of identity; rather, the model’s inherent characteristics play a greater role in determining how well it maintains a given identity.
Overall, these results highlight the challenges of maintaining consistent identity in LLM-based dialogues, emphasizing the need for further research on model-specific analysis or strategies for maintaining identity. We believe this study can lay a cornerstone for understanding how LLMs handle the identity of a given persona.

## Limitation

This work has four limitations when applying our findings to other studies. First, while we aimed to encourage open-ended responses, conversations followed structured themes to obtain coherence across multiple runs. As a result, questions were introduced to guide the dialogue, limiting full free-form interaction. Although this approach was necessary for maintaining a meaningful conversational flow, it may have influenced the natural development of identity drift.

Second, though our analysis focused on whether an LLM maintains its assigned persona, we did not examine the detailed dynamics of how individual identity factors fluctuate over time. Understanding the specific aspects of identity change, such as variations in emotional consistency or interpersonal parts, requires further investigation to deepen our comprehension of identity drift in LLMs.

Third, although we identified identity drift, we did not propose specific methods for controlling or mitigating it through prompt engineering or model adjustments. Future research should explore intervention strategies to stabilize persona identity and assess their effectiveness in long-term interactions.

Fourth, we tested LLMs with a simple set of persona descriptions. If persona descriptions contain more detailed or descriptive information, different outcomes might emerge. The impact of persona complexity on identity drift remains an open question, warranting further exploration to assess how variations in persona richness influence conversational consistency.

## References

- Abbasiantaeb et al. (2024)
Zahra Abbasiantaeb, Yifei Yuan, Evangelos Kanoulas, and Mohammad Aliannejadi. 2024.

Let the llms talk: Simulating human-to-human conversational qa via zero-shot llm-to-llm interactions.

In _Proceedings of the 17th ACM International Conference on Web Search and Data Mining_, pages 8–17.

- Afzoon et al. (2024)
Saleh Afzoon, Usman Naseem, Amin Beheshti, and Zahra Jamali. 2024.

Persobench: Benchmarking personalized response generation in
