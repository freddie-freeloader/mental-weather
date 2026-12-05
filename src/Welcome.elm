module Welcome exposing (view)

{-| The first visit. The words stay here. The bridge stores that the visit happened.

@docs view

-}

import Flowers.Welcome as FlowersWelcome
import Html exposing (Html)
import PansyMark


{-| `onBegin` opens today's check-in.
-}
view : msg -> Html msg
view onBegin =
    FlowersWelcome.view
        { title = "Welcome"
        , mark = PansyMark.view
        , ledes =
            [ "Ophelia's Pansies is a quiet place to check in with your thoughts and feelings."
            , "Pansies, that's for thoughts. Note the morning, note the evening, and see what today resembles."
            , "Your notes stay in this browser. Nothing is sent away."
            ]
        , storyTitle = "Ophelia's story"
        , story = story
        , beginLabel = "Begin today's check-in"
        , onBegin = onBegin
        }


story : List String
story =
    [ "Ophelia is a trans femme. She checks in with her mental weather each day, a morning note and an evening note, and she wanted that place to stay gentle."
    , "She says: I want you to relive those days, when a letter arrived only once a day, and to write thoughtful and kind words, as you might to someone you love."
    , "In Pansies, a letter can be for a future you, or for someone you love. You send a loved one's letter yourself, as a link or a file. It stays sealed until the day you chose, and the words travel inside the link, not through any server. It does not go out once a day. That older pace is the feeling."
    , "Ophelia's Flowers, and Pansies with them, are an art project by Ophelia, and partly privacy-preserving software. It tries to protect your privacy as well as it can. She shares it because she cares. She does not want to know your data."
    , "A check-in stays in this browser, in its local storage. There is no account and no analytics. A backup is a file you keep yourself."
    , "A letter is the one time the page reaches out. Sealing and opening ask the public drand network (https://api.drand.sh) for a time beacon. A letter to future you stays on this device; a letter to someone you love travels only inside the link you send. Neither can be read before the day you chose. A loved one's name, and the day it opens, can be seen in the link before then. The words cannot. If drand cannot be reached, the letter waits. GitHub Pages can host the page. It serves the app, not your notes."
    , "Ophelia hopes to write and look after this project by hand, more and more, and with extra care."
    , "Elm is beautiful, and it cares about beauty and kindness. Thank you, Evan Czaplicki (https://elm-lang.org)."
    ]
