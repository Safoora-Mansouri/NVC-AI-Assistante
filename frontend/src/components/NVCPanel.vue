
<template>
  <div class="app">

    <!-- NAVBAR -->
    <Navbar
      :userName="userName"
      @open-auth="openAuth"
      @logout="logout"
    />

    <!-- AUTH MODAL -->
    <AuthModal
      :show="showAuth"
      :mode="authMode"
      @close="showAuth = false"
      @logged-in="setUser"
      @switch-mode="authMode = $event"
    />

    <!-- NAME GATE -->
    <div
      v-if="!userName && !hasIdentity && !hasChat && !showAuth"
      class="name-gate"
    >
      <h3>May I know your name?</h3>

      <input
        class="input-name"
        v-model="tempName"
        placeholder="Your name (optional)"
        @keydown.enter="saveTempName"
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
    <div
      v-if="viewMode === 'chat'"
      class="chat-box"
      ref="chatBox"
    >

      <!-- LANDING PAGE -->
      <div v-if="!hasChat" class="landing-center">

        <img
          :src="sunflower"
          class="sunflower-icon"
          alt="sunflower"
        />

        <p class="landing-text">
          Ready to hear you...
        </p>

        <p class="landing-slogan">
          Every feeling has a story waiting to be discovered.
        </p>

      </div>

      <!-- MESSAGES -->
      <div
        v-for="(m, i) in messages"
        :key="i"
        class="msg-row"
      >

        <!-- AI MESSAGE -->
        <div v-if="m.role === 'assistant'" class="ai-row">

          <div class="ai-input">

            <img
              :src="sunflower"
              class="ai-avatar"
              alt="AI"
            />

            <div class="ai-bubble">
              {{ m.content }}
            </div>

          </div>

        </div>

        <!-- USER MESSAGE -->
        <div v-else class="user-bubble">
          {{ m.content }}
        </div>

      </div>

    </div>

    <!-- INPUT ZONE -->
    <div
      class="input-zone"
      :class="{ active: hasChat }"
    >

      <div class="input-wrapper">

        <textarea
          v-model="text"
          placeholder="Write your message..."
          @keydown.enter.exact.prevent="send"
        />

        <button
          class="send-btn"
          @click="send"
          :disabled="!text.trim()"
          aria-label="Send message"
        >
          ➤
        </button>

      </div>

      <!-- ANALYSIS -->
      <div
        v-if="viewMode === 'analysis'"
        class="analysis"
      >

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
            v-for="f in feelings"
            :key="f"
            class="tag"
          >
            {{ f }}
          </span>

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

        <div class="tags">

          <span
            v-for="n in needs"
            :key="n"
            class="tag need"
            @click="selectNeed(n)"
          >
            {{ n }}
          </span>

        </div>

        <!-- STRATEGY -->
        <div class="strategy-header">

          <img
            :src="manToGuide"
            class="strategy-icon"
            alt=""
          />

          <h3>Strategy</h3>

        </div>

        <div class="tags">

          <span
            v-for="s in strategy"
            :key="s"
            class="tag strategy"
          >
            {{ s }}
          </span>

        </div>

      </div>

    </div>

    <!-- FOOTER -->
    <div class="footer">

      <button
        class="footer-btn"
        :disabled="!hasChat"
        @click="analyze"
        v-if="viewMode === 'chat'"
      >
        Analyze
      </button>

      <button
        class="footer-btn secondary"
        v-if="viewMode === 'analysis'"
        @click="continueChat"
      >
        💬 Continue Chat
      </button>

    </div>

  </div>
</template>

<script>
import axios from "axios";

/* COMPONENTS */
import AuthModal from "./AuthModal.vue";
import Navbar from "./AppNavbar.vue";

/* ASSETS */
import sunflower from "@/assets/svg/sunflower.svg";
import manToGuide from "@/assets/svg/man-to-guide.svg";
import water from "@/assets/svg/water.svg";
import feelingIndicator from "@/assets/svg/feeling-indicator.svg";

export default {

  components: {
    Navbar,
    AuthModal
  },

  data() {
    return {

      /* ASSETS */
      authMode: "login",

      sunflower,
      manToGuide,
      water,
      feelingIndicator,

      /* CHAT */
      text: "",
      messages: [],
      viewMode: "chat",
      result: null,

      /* IDENTITY */
      hasIdentity: !!localStorage.getItem("userName"),

      tempName: "",

      userName: localStorage.getItem("userName") || "",

      /* AUTH */
      showAuth: false

    };
  },

  computed: {

    hasChat() {
      return this.messages.length > 0;
    },

    feelings() {
      return this.result
        ? [
            ...(this.result.feelings?.primary || []),
            ...(this.result.feelings?.secondary || [])
          ]
        : [];
    },

    needs() {
      return this.result
        ? [
            ...(this.result.needs?.emotional || []),
            ...(this.result.needs?.relational || []),
            ...(this.result.needs?.physical || [])
          ]
        : [];
    },

    strategy() {
      return this.result
        ? [
            ...(this.result.strategy?.first || []),
            ...(this.result.strategy?.second || [])
          ]
        : [];
    }

  },

  methods: {

    /* AUTH MODAL */
    openAuth(mode = "login") {
      this.authMode = mode;
      this.showAuth = true;
    },

    /* NAME GATE */
    saveTempName() {

      if (!this.tempName.trim()) return;

      this.userName = this.tempName.trim();

      localStorage.setItem("userName", this.userName);

      this.hasIdentity = true;

      this.tempName = "";

    },

    skipName() {

      this.userName = "";

      this.hasIdentity = true;

    },

    /* AUTH */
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

    /* CHAT */
    async send() {

      if (!this.text.trim()) return;

      const messageText = this.text.trim();

      // Immediately hide the name gate
      this.hasIdentity = true;

      this.messages.push({
        role: "user",
        content: messageText
      });

      this.text = "";

      try {

        const res = await axios.post(
          "https://nvc-ai-assistante.onrender.com/chat",
          {
            messages: this.messages,
            userName: this.userName
          }
        );

        let reply = res.data.reply;

        /* EMOTIONAL NAMING LOGIC */
        const emotionalTriggers = [
          "feel",
          "sad",
          "angry",
          "hurt",
          "lonely"
        ];

        const isEmotional = emotionalTriggers.some(w =>
          messageText.toLowerCase().includes(w)
        );

        if (this.userName && isEmotional) {
          reply = `${this.userName}, ${reply}`;
        }

        this.messages.push({
          role: "assistant",
          content: reply
        });

      } catch (error) {

        console.error("Chat error:", error);

        this.messages.push({
          role: "assistant",
          content: "I'm sorry, something went wrong. Please try again."
        });

      }

      this.$nextTick(() => {

        if (this.$refs.chatBox) {
          this.$refs.chatBox.scrollTop =
            this.$refs.chatBox.scrollHeight;
        }

      });

    },

    /* ANALYSIS */
    async analyze() {

      const fullText = this.messages
        .map(m => m.content)
        .join(" ");

      try {

        const res = await axios.post(
          "https://nvc-ai-assistante.onrender.com/analyze",
          {
            text: fullText,
            userName: this.userName
          }
        );

        this.result = res.data;

        this.viewMode = "analysis";

      } catch (error) {

        console.error("Analysis error:", error);

      }

    },

    continueChat() {

      this.viewMode = "chat";

    },

    selectNeed(n) {

      console.log("selected need:", n);

    }

  }

};
</script>
