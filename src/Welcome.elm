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
    , "Ophelia's Flowers, and Pansies with them, are partly an art project and partly privacy-preserving software. She shares them because she cares. She does not want to know your data."
    , "A check-in stays in this browser, in its local storage. There is no account and no analytics. A backup is a file you keep yourself."
    , "A letter to future you is the one time the page reaches out. Sealing and opening ask the public drand network (https://api.drand.sh) for a time beacon. The words stay on this device, and they cannot be read before the day you chose. If drand cannot be reached, the letter waits. GitHub Pages can host the page. It serves the app, not your notes."
    ]
