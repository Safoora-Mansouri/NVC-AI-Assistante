<template>
  <div class="app">

    <Navbar
      :userName="userName"
      @open-auth="openAuth"
      @logout="logout"
    />

    <AuthModal
      :show="showAuth"
      :mode="authMode"
      @close="showAuth = false"
      @logged-in="setUser"
      @switch-mode="authMode = $event"
    />

    <!-- OPTIONAL NAME -->
    <div
      v-if="!hasIdentity && !hasChat && !showAuth"
      class="name-gate"
    >
      <h3>May I know your name?</h3>

      <input
        v-model="tempName"
        class="input-name"
        placeholder="Your name (optional)"
        autocomplete="given-name"
        @keydown.enter.prevent="saveTempName"
      />

      <div class="gate-actions">
        <button @click="saveTempName">
          Continue
        </button>

        <button @click="skipName">
          Skip
        </button>
      </div>
    </div>

    <!-- CHAT -->
    <main
      v-if="viewMode === 'chat'"
      class="chat-box"
      ref="chatBox"
    >

      <div
        v-if="!hasChat"
        class="landing-center"
      >
        <img
          :src="sunflower"
          class="sunflower-icon"
          alt="Sunflower"
        />

        <p class="landing-text">
          Ready to hear you...
        </p>

        <p class="landing-slogan">
          Every feeling has a story waiting to be discovered.
        </p>
      </div>

      <div
        v-for="(message, index) in messages"
        :key="index"
        class="msg-row"
      >

        <div
          v-if="message.role === 'assistant'"
          class="ai-row"
        >
          <div class="ai-input">
            <img
              :src="sunflower"
              class="ai-avatar"
              alt=""
            />

            <div class="ai-bubble">
              {{ message.content }}
            </div>
          </div>
        </div>

        <div
          v-else
          class="user-bubble"
        >
          {{ message.content }}
        </div>

      </div>

      <div
        v-if="isSending"
        class="ai-row"
      >
        <div class="ai-input">
          <img
            :src="sunflower"
            class="ai-avatar"
            alt=""
          />

          <div class="ai-bubble typing-indicator">
            Listening...
          </div>
        </div>
      </div>

    </main>

    <!-- INPUT AND ANALYSIS AREA -->
    <section
      class="input-zone"
      :class="{
        active: hasChat,
        analyzing: viewMode === 'analysis'
      }"
    >

      <!-- MESSAGE INPUT -->
      <div
        v-if="viewMode === 'chat'"
        class="input-wrapper"
      >
        <textarea
          v-model="text"
          placeholder="Write your message..."
          rows="3"
          :disabled="isSending"
          aria-label="Your message"
          @keydown.enter.exact.prevent="send"
        />

        <button
          class="send-btn"
          type="button"
          aria-label="Send message"
          :disabled="!text.trim() || isSending"
          @click="send"
        >
          ➤
        </button>
      </div>

      <!-- OPTIONAL SELECTED NEED -->
      <div
        v-if="viewMode === 'chat' && selectedNeed"
        class="selected-need"
      >
        <span>
          Exploring:
          <strong>{{ selectedNeed }}</strong>
        </span>

        <button
          type="button"
          class="clear-need"
          aria-label="Clear selected need"
          @click="selectedNeed = null"
        >
          ×
        </button>
      </div>

      <!-- ANALYSIS -->
      <div
        v-if="viewMode === 'analysis'"
        class="analysis"
      >

        <div
          v-if="result && result.nvc_translation"
          class="nvc-reflection"
        >
          {{ result.nvc_translation }}
        </div>

        <!-- PHYSICAL SENSATIONS -->
        <div
          v-if="physicalSensations.length"
          class="analysis-section"
        >
          <div class="strategy-header">
            <img
              :src="water"
              class="strategy-icon"
              alt=""
            />
            <h3>Physical Sensations</h3>
          </div>

          <div class="tags">
            <span
              v-for="sensation in physicalSensations"
              :key="sensation"
              class="tag physical"
            >
              {{ sensation }}
            </span>
          </div>
        </div>

        <!-- FEELINGS -->
        <div class="strategy-header">
          <img
            :src="feelingIndicator"
            class="strategy-icon"
            alt=""
          />

          <h3>Feelings</h3>
        </div>

        <div class="tags">
          <span
            v-for="feeling in feelings"
            :key="feeling"
            class="tag"
          >
            {{ feeling }}
          </span>

          <p
            v-if="!feelings.length"
            class="empty-analysis"
          >
            No clear feelings identified yet.
          </p>
        </div>

        <!-- BODY AND EMOTION CONNECTIONS -->
        <div
          v-if="bodyEmotionConnections.length"
          class="analysis-section body-connections"
        >
          <div class="strategy-header">
            <img
              :src="feelingIndicator"
              class="strategy-icon"
              alt=""
            />
            <h3>Body &amp; Emotion Connections</h3>
          </div>

          <div
            v-for="(connection, index) in bodyEmotionConnections"
            :key="`${connection.physical_sensation}-${index}`"
            class="connection-item"
          >
            <p class="connection-title">
              <strong>{{ connection.physical_sensation }}</strong>
              <span
                v-if="connection.evidence"
                class="connection-evidence"
              >
                {{ connection.evidence === 'user_stated'
                  ? 'You described this connection'
                  : connection.evidence === 'possible'
                    ? 'Possible connection'
                    : 'Connection not yet clear' }}
              </span>
            </p>

            <p
              v-if="connection.possible_emotions.length"
              class="connection-emotions"
            >
              {{ connection.possible_emotions.join(", ") }}
            </p>

            <p
              v-if="connection.explanation"
              class="connection-explanation"
            >
              {{ connection.explanation }}
            </p>
          </div>
        </div>
                <!-- NEEDS -->
        <div class="strategy-header">
          <img
            :src="water"
            class="strategy-icon"
            alt=""
          />
          <h3>Essential Needs</h3>
        </div>

        <div
          class="need-category"
          v-if="result?.needs?.physical?.length"
        >
          <h4 class="strategy-subtitle">Physical Needs</h4>

          <div class="tags">
            <button
              v-for="need in result.needs.physical.slice(0, 5)"
              :key="`physical-${need}`"
              type="button"
              class="tag need"
              :class="{ selected: selectedNeed === need }"
              @click="selectNeed(need)"
            >
              {{ need }}
            </button>
          </div>
        </div>

        <div
          class="need-category"
          v-if="result?.needs?.emotional?.length"
        >
          <h4 class="strategy-subtitle">Emotional Needs</h4>

          <div class="tags">
            <button
              v-for="need in result.needs.emotional.slice(0, 5)"
              :key="`emotional-${need}`"
              type="button"
              class="tag need"
              :class="{ selected: selectedNeed === need }"
              @click="selectNeed(need)"
            >
              {{ need }}
            </button>
          </div>
        </div>

        <div
          class="need-category"
          v-if="result?.needs?.relational?.length"
        >
          <h4 class="strategy-subtitle">Relational Needs</h4>

          <div class="tags">
            <button
              v-for="need in result.needs.relational.slice(0, 5)"
              :key="`relational-${need}`"
              type="button"
              class="tag need"
              :class="{ selected: selectedNeed === need }"
              @click="selectNeed(need)"
            >
              {{ need }}
            </button>
          </div>
        </div>

        <p
          v-if="!needs.length"
          class="empty-analysis"
        >
          No clear needs identified yet.
        </p>

        <p
          v-if="selectedNeed"
          class="need-hint"
        >
          You selected "{{ selectedNeed }}".
          You can explore it in the conversation if you wish.
        </p>

        <!-- STRATEGIES -->
        <div
          v-if="immediateStrategies.length || longerTermStrategies.length"
          class="strategy-header"
        >
          <img
            :src="manToGuide"
            class="strategy-icon"
            alt=""
          />
          <h3>Possible Strategies</h3>
        </div>

        <div
          v-if="immediateStrategies.length"
          class="strategy-group"
        >
          <h4 class="strategy-subtitle">Try now</h4>

          <div class="tags">
            <span
              v-for="(item, index) in immediateStrategies"
              :key="`now-${index}-${item}`"
              class="tag strategy"
            >
              {{ item }}
            </span>
          </div>
        </div>

        <div
          v-if="longerTermStrategies.length"
          class="strategy-group"
        >
          <h4 class="strategy-subtitle">For later, if useful</h4>

          <div class="tags">
            <span
              v-for="(item, index) in longerTermStrategies"
              :key="`later-${index}-${item}`"
              class="tag strategy"
            >
              {{ item }}
            </span>
          </div>
        </div>

        <p
          v-if="!immediateStrategies.length && !longerTermStrategies.length"
          class="empty-analysis"
        >
          Sometimes understanding comes before taking action.
        </p>

        <p class="analysis-note">
          These are possibilities, not conclusions.
          Keep what feels meaningful to you.
        </p>

      </div>

      <!-- ERRORS -->
      <p
        v-if="chatError"
        class="request-error"
        role="alert"
      >
        {{ chatError }}
      </p>

      <p
        v-if="analysisError"
        class="request-error"
        role="alert"
      >
        {{ analysisError }}
      </p>

    </section>

    <!-- FOOTER -->
    <footer class="footer">

      <button
        v-if="viewMode === 'chat'"
        class="footer-btn"
        :disabled="!hasUserMessages || isSending || isAnalyzing"
        @click="analyze"
      >
        {{ isAnalyzing ? "Analyzing..." : "Analyze" }}
      </button>

      <button
        v-if="viewMode === 'analysis'"
        class="footer-btn secondary"
        @click="continueChat"
      >
        💬 Continue Chat
      </button>

    </footer>

  </div>
</template>

<script>
import axios from "axios";

import AuthModal from "./AuthModal.vue";
import Navbar from "./AppNavbar.vue";

import sunflower from "@/assets/svg/sunflower.svg";
import manToGuide from "@/assets/svg/man-to-guide.svg";
import water from "@/assets/svg/water.svg";
import feelingIndicator from "@/assets/svg/feeling-indicator.svg";

const API_URL = "https://nvc-ai-assistante.onrender.com";

export default {
  name: "NVCPanel",

  components: {
    Navbar,
    AuthModal
  },

  data() {
    return {
      authMode: "login",

      sunflower,
      manToGuide,
      water,
      feelingIndicator,

      // Conversation
      text: "",
      messages: [],
      viewMode: "chat",

      // Analysis
      result: null,
      selectedNeed: null,

      // Loading states
      isSending: false,
      isAnalyzing: false,

      // Error messages
      chatError: "",
      analysisError: "",

      // Identity
      hasIdentity: !!localStorage.getItem("userName"),
      tempName: "",
      userName: localStorage.getItem("userName") || "",

      // Authentication
      showAuth: false
    };
  },
    computed: {
    hasChat() {
      return this.messages.length > 0;
    },

    hasUserMessages() {
      return this.messages.some(
        message => message.role === "user"
      );
    },

    physicalSensations() {
      return Array.isArray(this.result?.physical_sensations)
        ? [...new Set(this.result.physical_sensations)].slice(0, 3)
        : [];
    },

    feelings() {
      if (!this.result?.feelings) return [];

      return [
        ...(this.result.feelings.primary || []),
        ...(this.result.feelings.secondary || [])
      ].slice(0, 5);
    },

    bodyEmotionConnections() {
      return Array.isArray(this.result?.body_emotion_connections)
        ? this.result.body_emotion_connections
            .filter(item => item && typeof item.physical_sensation === "string")
            .slice(0, 3)
        : [];
    },

    needs() {
      if (!this.result?.needs) return [];

      return [
        ...(this.result.needs.emotional || []),
        ...(this.result.needs.relational || []),
        ...(this.result.needs.physical || [])
      ].slice(0, 5);
    },

    immediateStrategies() {
      return Array.isArray(this.result?.strategy?.first)
        ? this.result.strategy.first.slice(0, 2)
        : [];
    },

    longerTermStrategies() {
      return Array.isArray(this.result?.strategy?.second)
        ? this.result.strategy.second.slice(0, 2)
        : [];
    }
  },

  methods: {
    // ----------------------------------------------
    // AUTHENTICATION
    // ----------------------------------------------

    openAuth(mode = "login") {
      this.authMode = mode;
      this.showAuth = true;
    },

    setUser(name) {
      this.userName = name;

      localStorage.setItem("userName", name);

      this.hasIdentity = true;
      this.showAuth = false;
    },

    logout() {
      this.userName = "";

      localStorage.removeItem("userName");
      localStorage.removeItem("token");

      this.hasIdentity = false;
    },

    // ----------------------------------------------
    // OPTIONAL NAME
    // ----------------------------------------------

    saveTempName() {
      const name = this.tempName.trim();

      if (!name) {
        this.skipName();
        return;
      }

      this.userName = name;

      localStorage.setItem("userName", name);

      this.hasIdentity = true;
      this.tempName = "";
    },

    skipName() {
      this.userName = "";
      this.hasIdentity = true;
    },

    // ----------------------------------------------
    // SEND CHAT MESSAGE
    // ----------------------------------------------

    async send() {
      const messageText = this.text.trim();

      if (!messageText || this.isSending) return;

      this.chatError = "";
      this.analysisError = "";
      this.hasIdentity = true;

      this.messages.push({
        role: "user",
        content: messageText
      });

      this.text = "";
      this.isSending = true;

      try {
        const response = await axios.post(
          `${API_URL}/chat`,
          {
            messages: this.messages,
            userName: this.userName,

            // Previous analysis is optional context.
            analysisContext: this.result || null,

            // The user's voluntary selection.
            selectedNeed: this.selectedNeed || null
          }
        );

        const reply = response.data?.reply;

        if (typeof reply !== "string" || !reply.trim()) {
          throw new Error("Empty AI response.");
        }

        this.messages.push({
          role: "assistant",
          content: reply.trim()
        });

      } catch (error) {
        console.error("Chat error:", error);

        this.chatError =
          "Your message could not be sent. Please try again.";

      } finally {
        this.isSending = false;
        this.scrollToBottom();
      }
    },

    // ----------------------------------------------
    // ANALYZE USER MESSAGES ONLY
    // ----------------------------------------------

    async analyze() {
      if (!this.hasUserMessages || this.isAnalyzing) return;

      this.chatError = "";
      this.analysisError = "";
      this.isAnalyzing = true;

      const userText = this.messages
        .filter(message => message.role === "user")
        .map(message => message.content)
        .join("\n\n");

      try {
        const response = await axios.post(
          `${API_URL}/analyze`,
          {
            text: userText,
            userName: this.userName
          }
        );

        if (!response.data || typeof response.data !== "object") {
          throw new Error("Invalid analysis response.");
        }

        this.result = response.data;
        this.selectedNeed = null;
        this.viewMode = "analysis";

      } catch (error) {
        console.error("Analysis error:", error);

        this.analysisError =
          "The analysis could not be completed. Please try again.";

      } finally {
        this.isAnalyzing = false;
      }
    },

    // ----------------------------------------------
    // RETURN TO CHAT
    // ----------------------------------------------

    continueChat() {
      this.viewMode = "chat";

      this.chatError = "";
      this.analysisError = "";

      this.$nextTick(() => {
        this.scrollToBottom();
      });
    },

    // ----------------------------------------------
    // SELECT A NEED
    // ----------------------------------------------

    selectNeed(need) {
      this.selectedNeed =
        this.selectedNeed === need
          ? null
          : need;
    },

    // ----------------------------------------------
    // SCROLL CHAT
    // ----------------------------------------------

    scrollToBottom() {
      this.$nextTick(() => {
        const chatBox = this.$refs.chatBox;

        if (chatBox) {
          chatBox.scrollTop = chatBox.scrollHeight;
        }
      });
    }
  }
};
</script>